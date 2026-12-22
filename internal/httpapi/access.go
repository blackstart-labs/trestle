package httpapi

import (
	"context"
	"net/http"

	"github.com/google/uuid"
	"github.com/maruf-pfc/trestle/internal/identity"
)

type membershipAccessKey struct{}

func requestAccess(r *http.Request) identity.MembershipAccess {
	a, _ := r.Context().Value(membershipAccessKey{}).(identity.MembershipAccess)
	return a
}

// authorizeWorkspaceRequest is deliberately centralized at the authenticated
// route boundary: new workspace-only resources are denied to restricted
// members unless explicitly granted. No client-side checks are relied on.
func (s *Server) authorizeWorkspaceRequest(w http.ResponseWriter, r *http.Request, userID uuid.UUID) (*http.Request, bool) {
	raw := r.PathValue("workspace_id")
	if raw == "" {
		return r, true
	}
	workspaceID, err := uuid.Parse(raw)
	if err != nil {
		badRequest(w, "Invalid path parameter: workspace_id")
		return r, false
	}
	a, err := identity.GetMembershipAccess(r.Context(), s.Pool, workspaceID, userID)
	if err != nil {
		internal(w, "failed to check access scope", err)
		return r, false
	}
	if a.Role == "" {
		notFound(w)
		return r, false
	}
	if a.Scope == identity.AccessWorkspace {
		return r.WithContext(context.WithValue(r.Context(), membershipAccessKey{}, a)), true
	}
	if a.Scope != identity.AccessProjects {
		notFound(w)
		return r, false
	}
	if rawProject := r.PathValue("project_id"); rawProject != "" {
		projectID, err := uuid.Parse(rawProject)
		if err != nil {
			badRequest(w, "Invalid path parameter: project_id")
			return r, false
		}
		if !a.Allows(projectID) {
			notFound(w)
			return r, false
		}
	} else {
		// These list endpoints filter the actual results by the grant set.
		switch r.Pattern {
		case "GET /api/v1/workspaces/{workspace_id}/projects",
			"GET /api/v1/workspaces/{workspace_id}/tasks",
			"GET /api/v1/workspaces/{workspace_id}/image":
		case "DELETE /api/v1/workspaces/{workspace_id}/members/{user_id}":
			if r.PathValue("user_id") != userID.String() {
				forbidden(w)
				return r, false
			}
		default:
			forbidden(w)
			return r, false
		}
	}
	return r.WithContext(context.WithValue(r.Context(), membershipAccessKey{}, a)), true
}

func (s *Server) canAccessProject(w http.ResponseWriter, r *http.Request, workspaceID, projectID, userID uuid.UUID) (identity.MembershipAccess, bool) {
	a, err := identity.GetMembershipAccess(r.Context(), s.Pool, workspaceID, userID)
	if err != nil {
		internal(w, "failed to check project access", err)
		return a, false
	}
	if !a.Allows(projectID) {
		notFound(w)
		return a, false
	}
	return a, true
}
