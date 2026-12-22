package identity

import (
	"context"
	"errors"
	"slices"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

const (
	AccessWorkspace = "workspace"
	AccessProjects  = "projects"
)

type MembershipAccess struct {
	Role       string
	Scope      string
	ProjectIDs []uuid.UUID
}

func (a MembershipAccess) Allows(projectID uuid.UUID) bool {
	return a.Role != "" && (a.Scope == AccessWorkspace || (a.Scope == AccessProjects && slices.Contains(a.ProjectIDs, projectID)))
}

// GetMembershipAccess is the authoritative effective project scope. An empty
// role is returned for non-members and disabled users.
func GetMembershipAccess(ctx context.Context, db Querier, workspaceID, userID uuid.UUID) (MembershipAccess, error) {
	var a MembershipAccess
	err := db.QueryRow(ctx, `SELECT wm.role, wm.access_scope,
		ARRAY(SELECT pa.project_id FROM workspace_project_access pa
		      WHERE pa.workspace_id=wm.workspace_id AND pa.user_id=wm.user_id ORDER BY pa.project_id)
		FROM workspace_memberships wm JOIN users u ON u.id=wm.user_id
		WHERE wm.workspace_id=$1 AND wm.user_id=$2 AND u.disabled_at IS NULL`, workspaceID, userID).
		Scan(&a.Role, &a.Scope, &a.ProjectIDs)
	if errors.Is(err, pgx.ErrNoRows) {
		return MembershipAccess{}, nil
	}
	return a, err
}

// ValidateAccess rejects incompatible roles, duplicate or foreign project IDs.
// A restricted member may have no grants after revocation/project deletion.
func ValidateAccess(scope, role string, projectIDs []uuid.UUID) bool {
	if scope == AccessWorkspace {
		return len(projectIDs) == 0
	}
	if scope != AccessProjects || (role != "member" && role != "guest") {
		return false
	}
	seen := make(map[uuid.UUID]bool, len(projectIDs))
	for _, id := range projectIDs {
		if id == uuid.Nil || seen[id] {
			return false
		}
		seen[id] = true
	}
	return true
}

// setProjectAccess atomically replaces a member's grants. The composite
// foreign key also rejects any project belonging to another workspace.
func setProjectAccess(ctx context.Context, tx pgx.Tx, workspaceID, userID uuid.UUID, scope string, projectIDs []uuid.UUID) error {
	for _, projectID := range projectIDs {
		var exists bool
		if err := tx.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM projects WHERE workspace_id=$1 AND id=$2)`, workspaceID, projectID).Scan(&exists); err != nil {
			return err
		}
		if !exists {
			return ErrNotFound
		}
	}
	if _, err := tx.Exec(ctx, `UPDATE workspace_memberships SET access_scope=$1,updated_at=now() WHERE workspace_id=$2 AND user_id=$3`, scope, workspaceID, userID); err != nil {
		return MapErr(err)
	}
	if _, err := tx.Exec(ctx, `DELETE FROM workspace_project_access WHERE workspace_id=$1 AND user_id=$2`, workspaceID, userID); err != nil {
		return err
	}
	for _, projectID := range projectIDs {
		if _, err := tx.Exec(ctx, `INSERT INTO workspace_project_access (workspace_id,user_id,project_id) VALUES ($1,$2,$3)`, workspaceID, userID, projectID); err != nil {
			return MapErr(err)
		}
	}
	return discardInaccessibleTimers(ctx, tx, workspaceID, userID)
}

// Existing logged time remains untouched. A revoked timer cannot continue
// writing into a project the member can no longer access.
func discardInaccessibleTimers(ctx context.Context, tx pgx.Tx, workspaceID, userID uuid.UUID) error {
	_, err := tx.Exec(ctx, `UPDATE task_timers tm SET state='discarded',ended_at=now(),updated_at=now()
		WHERE tm.workspace_id=$1 AND tm.user_id=$2 AND tm.state='active'
		  AND NOT EXISTS (SELECT 1 FROM workspace_memberships wm
		      WHERE wm.workspace_id=tm.workspace_id AND wm.user_id=tm.user_id AND wm.role<>'guest'
		        AND (wm.access_scope='workspace' OR EXISTS (
		            SELECT 1 FROM workspace_project_access pa
		            WHERE pa.workspace_id=wm.workspace_id AND pa.user_id=wm.user_id AND pa.project_id=tm.project_id)))`, workspaceID, userID)
	return err
}

func UpdateWorkspaceMemberAccess(ctx context.Context, pool *pgxpool.Pool, actorID *uuid.UUID, workspaceID, userID uuid.UUID, scope string, projectIDs []uuid.UUID) (MemberProjection, error) {
	tx, err := pool.Begin(ctx)
	if err != nil {
		return MemberProjection{}, err
	}
	defer tx.Rollback(ctx)
	role, err := lockMembership(ctx, tx, workspaceID, userID, ErrNotFound)
	if err != nil {
		return MemberProjection{}, err
	}
	if !ValidateAccess(scope, role, projectIDs) {
		return MemberProjection{}, ErrForbidden
	}
	if err := setProjectAccess(ctx, tx, workspaceID, userID, scope, projectIDs); err != nil {
		return MemberProjection{}, err
	}
	m, err := readMember(ctx, tx, workspaceID, userID)
	if err != nil {
		return MemberProjection{}, err
	}
	if err := RecordAuditEvent(ctx, tx, actorID, "workspace.member_access_updated", map[string]any{
		"workspace_id": workspaceID, "target_user_id": userID, "access_scope": scope, "project_ids": projectIDs,
	}); err != nil {
		return MemberProjection{}, err
	}
	return m, tx.Commit(ctx)
}

const memberColumns = `u.id, u.username, u.display_name, wm.role, (u.avatar_data IS NOT NULL), u.avatar_updated_at, wm.access_scope,
	ARRAY(SELECT pa.project_id FROM workspace_project_access pa
	      WHERE pa.workspace_id=wm.workspace_id AND pa.user_id=wm.user_id ORDER BY pa.project_id)`

func scanMember(row pgx.Row) (MemberProjection, error) {
	var m MemberProjection
	err := row.Scan(&m.UserID, &m.Username, &m.DisplayName, &m.Role, &m.HasAvatar, &m.AvatarUpdatedAt, &m.AccessScope, &m.ProjectIDs)
	return m, err
}

func readMember(ctx context.Context, db Querier, workspaceID, userID uuid.UUID) (MemberProjection, error) {
	m, err := scanMember(db.QueryRow(ctx, `SELECT `+memberColumns+`
		FROM workspace_memberships wm JOIN users u ON u.id=wm.user_id
		WHERE wm.workspace_id=$1 AND wm.user_id=$2 AND u.disabled_at IS NULL`, workspaceID, userID))
	return m, MapErr(err)
}

// ListProjectMembers returns eligible assignees only; other project grants
// are never included in the project roster response.
func ListProjectMembers(ctx context.Context, db Querier, workspaceID, projectID uuid.UUID) ([]MemberProjection, error) {
	rows, err := db.Query(ctx, `SELECT `+memberColumns+`
		FROM workspace_memberships wm JOIN users u ON u.id=wm.user_id
		WHERE wm.workspace_id=$1 AND u.disabled_at IS NULL
		  AND EXISTS (SELECT 1 FROM projects p WHERE p.id=$2 AND p.workspace_id=$1)
		  AND (wm.access_scope='workspace' OR EXISTS (
		      SELECT 1 FROM workspace_project_access pa
		      WHERE pa.workspace_id=wm.workspace_id AND pa.user_id=wm.user_id AND pa.project_id=$2))
		ORDER BY u.display_name,u.username`, workspaceID, projectID)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (MemberProjection, error) {
		m, err := scanMember(row)
		m.ProjectIDs = nil
		return m, err
	})
}
