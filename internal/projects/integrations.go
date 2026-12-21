package projects

import (
	"context"
	"errors"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/maruf-pfc/trestle/internal/securestore"
)

// ErrIntegrationProtected prevents a missing key from silently downgrading an
// already-encrypted credential to plaintext.
var ErrIntegrationProtected = errors.New("integration credential is protected")

func IntegrationCredentialAAD(ws, project uuid.UUID, provider string) string {
	return ws.String() + "/" + project.String() + "/" + provider
}

type Integration struct {
	Provider      string     `json:"provider"`
	Secret        string     `json:"-"`
	ChatID        string     `json:"chat_id"`
	TopicID       string     `json:"topic_id,omitempty"`
	LastAttemptAt *time.Time `json:"last_attempt_at"`
	LastError     string     `json:"last_error"`
}

func ListIntegrations(ctx context.Context, db Querier, ws, project uuid.UUID) ([]Integration, error) {
	rows, err := db.Query(ctx, `SELECT provider, secret, chat_id, topic_id, last_attempt_at, last_error
 FROM project_integrations WHERE workspace_id=$1 AND project_id=$2 ORDER BY provider`, ws, project)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(r pgx.CollectableRow) (Integration, error) {
		var i Integration
		err := r.Scan(&i.Provider, &i.Secret, &i.ChatID, &i.TopicID, &i.LastAttemptAt, &i.LastError)
		return i, err
	})
}

func SaveIntegration(ctx context.Context, db Querier, ws, project uuid.UUID, i Integration) error {
	tag, err := db.Exec(ctx, `INSERT INTO project_integrations (workspace_id, project_id, provider, secret, chat_id, topic_id)
 SELECT workspace_id, id, $3, $4, $5, $6 FROM projects WHERE workspace_id=$1 AND id=$2 AND archived_at IS NULL
 ON CONFLICT (workspace_id, project_id, provider) DO UPDATE SET secret=EXCLUDED.secret,
 chat_id=EXCLUDED.chat_id, topic_id=EXCLUDED.topic_id, last_attempt_at=NULL, last_error=''
 WHERE NOT starts_with(project_integrations.secret, $7) OR starts_with(EXCLUDED.secret, $7)`, ws, project, i.Provider, i.Secret, i.ChatID, i.TopicID, securestore.Prefix)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		var protected bool
		err = db.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM project_integrations i
 JOIN projects p ON p.workspace_id=i.workspace_id AND p.id=i.project_id
 WHERE i.workspace_id=$1 AND i.project_id=$2 AND i.provider=$3
 AND p.archived_at IS NULL AND starts_with(i.secret, $4))`, ws, project, i.Provider, securestore.Prefix).Scan(&protected)
		if err != nil {
			return err
		}
		if protected && !securestore.IsProtected(i.Secret) {
			return ErrIntegrationProtected
		}
		return ErrNotFound
	}
	return nil
}

func DeleteIntegration(ctx context.Context, db Querier, ws, project uuid.UUID, provider string) error {
	_, err := db.Exec(ctx, `DELETE FROM project_integrations WHERE workspace_id=$1 AND project_id=$2 AND provider=$3`, ws, project, provider)
	return err
}

// ClaimIntegrationTest reserves the cooldown in the database before contacting
// the provider. Concurrent requests (including on other server instances)
// cannot both claim the same unchanged configuration.
func ClaimIntegrationTest(ctx context.Context, db Querier, ws, project uuid.UUID, i Integration) (bool, error) {
	tag, err := db.Exec(ctx, `UPDATE project_integrations AS i
 SET last_attempt_at=now()
 WHERE i.workspace_id=$1 AND i.project_id=$2 AND i.provider=$3 AND i.secret=$4 AND i.chat_id=$5 AND i.topic_id=$6
 AND (i.last_attempt_at IS NULL OR i.last_attempt_at <= now() - interval '5 seconds')
 AND EXISTS (SELECT 1 FROM projects p WHERE p.workspace_id=i.workspace_id AND p.id=i.project_id AND p.archived_at IS NULL)`,
		ws, project, i.Provider, i.Secret, i.ChatID, i.TopicID)
	return err == nil && tag.RowsAffected() == 1, err
}

func RecordIntegrationAttempt(ctx context.Context, db Querier, ws, project uuid.UUID, i Integration, message string) error {
	tag, err := db.Exec(ctx, `UPDATE project_integrations SET last_attempt_at=now(), last_error=$7
 WHERE workspace_id=$1 AND project_id=$2 AND provider=$3 AND secret=$4 AND chat_id=$5 AND topic_id=$6`, ws, project, i.Provider, i.Secret, i.ChatID, i.TopicID, message)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return errors.New("integration changed during delivery")
	}
	return nil
}
