package httpapi

import (
	"context"
	"fmt"
	"net/http"
	"testing"

	"github.com/maruf-pfc/trestle/internal/identity"
)

func TestProjectScopedMembership(t *testing.T) {
	app := newApp(t)
	const pw = "project-access-password"
	owner, ws := ptBootstrap(app, "owner", pw, "Owner", "Studio", "studio")
	member := app.createUser("restricted", pw, "Restricted member")
	other := app.createUser("other", pw, "Other member")
	full := app.createUser("full", pw, "Full member")
	guest := app.createUser("guest", pw, "Guest")
	ptAddMember(app, owner.ID, ws, full.ID, "member")
	c := app.login("owner", pw)
	base := fmt.Sprintf("/api/v1/workspaces/%s", ws)
	createProject := func(base, key string) string {
		t.Helper()
		return ptExpect(t, c.do("POST", base+"/projects", map[string]string{"name": key, "slug": "project-" + key, "key": key}), http.StatusCreated).JSON(t)["id"].(string)
	}
	alpha := createProject(base, "ALPHA")
	beta := createProject(base, "BETA")
	foreign := createProject(fmt.Sprintf("/api/v1/workspaces/%s", ptForeignWorkspace(app, owner.ID, "Foreign", "foreign")), "FOREIGN")
	add := func(username, role string, ids ...string) testResponse {
		t.Helper()
		return c.do("POST", base+"/members", map[string]any{"username": username, "role": role, "access_scope": "projects", "project_ids": ids})
	}
	ptExpect(t, add("restricted", "admin", alpha), http.StatusBadRequest)
	ptExpect(t, add("restricted", "member", foreign), http.StatusNotFound)
	ptExpect(t, add("restricted", "member", alpha, alpha), http.StatusBadRequest)
	ptExpect(t, add("restricted", "member"), http.StatusBadRequest)
	ptExpect(t, add("restricted", "member", alpha), http.StatusCreated)
	ptExpect(t, add("other", "member", beta), http.StatusCreated)
	ptExpect(t, add("guest", "guest", alpha), http.StatusCreated)

	// Projection returns the avatar for selected people, not just their names.
	if err := identity.SetUserAvatar(context.Background(), app.pool, member.ID, []byte("avatar"), "image/png"); err != nil {
		t.Fatal(err)
	}
	if err := identity.SetUserAvatar(context.Background(), app.pool, other.ID, []byte("avatar"), "image/png"); err != nil {
		t.Fatal(err)
	}
	m := app.login("restricted", pw)
	g := app.login("guest", pw)
	f := app.login("full", pw)
	workspaces := ptLen(t, "workspaces", ptExpect(t, m.do("GET", "/api/v1/workspaces", nil), http.StatusOK).JSON(t)["workspaces"], 1)
	ptEq(t, "scope", workspaces[0].(map[string]any)["access_scope"], "projects")
	list := ptLen(t, "projects", ptExpect(t, m.do("GET", base+"/projects", nil), http.StatusOK).JSON(t)["projects"], 1)
	ptEq(t, "visible project", list[0].(map[string]any)["id"], alpha)
	ptLen(t, "legacy full access", ptExpect(t, f.do("GET", base+"/projects", nil), http.StatusOK).JSON(t)["projects"], 2)
	ap, bp := base+"/projects/"+alpha, base+"/projects/"+beta
	ptExpect(t, m.do("GET", ap, nil), http.StatusOK)
	ptExpect(t, m.do("GET", bp, nil), http.StatusNotFound)
	ptExpect(t, m.do("GET", bp+"/members", nil), http.StatusNotFound)
	for _, path := range []string{"/members", "/planning", "/documents", "/boards", "/time-report", "/export"} {
		ptExpect(t, m.do("GET", base+path, nil), http.StatusForbidden)
	}
	members := ptLen(t, "project members", ptExpect(t, m.do("GET", ap+"/members", nil), http.StatusOK).JSON(t)["members"], 4)
	for _, raw := range members {
		item := raw.(map[string]any)
		if item["user_id"] == other.ID.String() || item["project_ids"] != nil {
			t.Fatalf("unrelated grants exposed: %v", item)
		}
		if item["user_id"] == member.ID.String() {
			ptEq(t, "project avatar", item["avatar_url"], "/api/v1/users/"+member.ID.String()+"/avatar")
		}
	}
	ptExpect(t, m.do("GET", "/api/v1/users/"+other.ID.String()+"/avatar", nil), http.StatusNotFound)
	ptExpect(t, c.do("GET", "/api/v1/users/"+other.ID.String()+"/avatar", nil), http.StatusOK)

	taskA := ptExpect(t, m.do("POST", ap+"/tasks", map[string]any{"title": "Visible task", "assignee_ids": []string{member.ID.String()}}), http.StatusCreated).JSON(t)
	taskB := ptExpect(t, c.do("POST", bp+"/tasks", map[string]any{"title": "Private task"}), http.StatusCreated).JSON(t)
	aid, bid := taskA["id"].(string), taskB["id"].(string)
	at, bt := ap+"/tasks/"+aid, bp+"/tasks/"+bid
	ptExpect(t, m.do("GET", bt, nil), http.StatusNotFound)
	ptExpect(t, m.do("POST", bp+"/tasks", map[string]any{"title": "Denied"}), http.StatusNotFound)
	ptExpect(t, g.do("GET", at, nil), http.StatusOK)
	ptExpect(t, g.do("POST", ap+"/tasks", map[string]any{"title": "Denied"}), http.StatusForbidden)
	ptExpect(t, g.do("POST", at+"/comments", map[string]string{"content": "Thanks"}), http.StatusCreated)
	ptExpect(t, c.do("POST", bt+"/assignees", map[string]string{"user_id": member.ID.String()}), http.StatusNotFound)
	ptExpect(t, c.do("POST", bp+"/tasks", map[string]any{"title": "Invalid assignment", "assignee_ids": []string{member.ID.String()}}), http.StatusNotFound)
	ptLen(t, "no partial task created", ptExpect(t, c.do("GET", bp+"/tasks", nil), http.StatusOK).JSON(t)["tasks"], 1)
	results := ptLen(t, "filtered search", ptExpect(t, m.do("GET", base+"/tasks?query=task&limit=1", nil), http.StatusOK).JSON(t)["tasks"], 1)
	ptEq(t, "search result", results[0].(map[string]any)["id"], aid)
	ptLen(t, "hidden search", ptExpect(t, m.do("GET", base+"/tasks?query=Private", nil), http.StatusOK).JSON(t)["tasks"], 0)

	dep := ptExpect(t, c.do("POST", at+"/dependencies", map[string]string{"related_task_id": bid, "direction": "blocked_by"}), http.StatusCreated).JSON(t)["dependency"].(map[string]any)["id"].(string)
	ptLen(t, "hidden dependency", ptExpect(t, m.do("GET", at+"/dependencies", nil), http.StatusOK).JSON(t)["blocked_by"], 0)
	ptExpect(t, m.do("POST", at+"/dependencies", map[string]string{"related_task_id": bid, "direction": "blocks"}), http.StatusNotFound)
	ptExpect(t, m.do("DELETE", at+"/dependencies/"+dep, nil), http.StatusNotFound)
	activities := ptExpect(t, m.do("GET", at+"/activity", nil), http.StatusOK).JSON(t)["activities"].([]any)
	for _, raw := range activities {
		if raw.(map[string]any)["action"] == "dependency.added" {
			t.Fatal("hidden dependency history exposed")
		}
	}

	// Activity for newly linked tasks inside the granted project remains visible.
	localTask := ptExpect(t, m.do("POST", ap+"/tasks", map[string]string{"title": "Another task"}), http.StatusCreated).JSON(t)["id"].(string)
	ptExpect(t, m.do("POST", at+"/dependencies", map[string]string{"related_task_id": localTask, "direction": "blocked_by"}), http.StatusCreated)
	ptLen(t, "visible dependency", ptExpect(t, m.do("GET", at+"/dependencies", nil), http.StatusOK).JSON(t)["blocked_by"], 1)
	visibleActivity := ptExpect(t, m.do("GET", at+"/activity", nil), http.StatusOK).JSON(t)["activities"].([]any)
	visibleDependencies := 0
	for _, raw := range visibleActivity {
		if raw.(map[string]any)["action"] == "dependency.added" {
			visibleDependencies++
		}
	}
	if visibleDependencies != 1 {
		t.Fatalf("visible dependency activities = %d, want 1", visibleDependencies)
	}

	accessPath := base + "/members/" + member.ID.String() + "/access"
	ptExpect(t, m.do("PUT", accessPath, map[string]string{"access_scope": "workspace"}), http.StatusForbidden)
	ptExpect(t, c.do("PATCH", base+"/members/"+member.ID.String(), map[string]string{"role": "admin"}), http.StatusForbidden)
	ptExpect(t, c.do("PUT", base+"/members/"+owner.ID.String()+"/access", map[string]any{"access_scope": "projects", "project_ids": []string{alpha}}), http.StatusBadRequest)
	ptExpect(t, c.do("PUT", accessPath, map[string]any{"access_scope": "projects", "project_ids": []string{foreign}}), http.StatusNotFound)
	ptExpect(t, m.do("POST", "/api/v1/timer", map[string]string{"task_id": bid}), http.StatusNotFound)
	timer := ptExpect(t, m.do("POST", "/api/v1/timer", map[string]string{"task_id": aid}), http.StatusCreated).JSON(t)["timer"].(map[string]any)["id"]
	updated := ptExpect(t, c.do("PUT", accessPath, map[string]any{"access_scope": "projects", "project_ids": []string{beta}}), http.StatusOK).JSON(t)
	ptEq(t, "updated scope", updated["access_scope"], "projects")
	ptEq(t, "updated grant", ptLen(t, "project IDs", updated["project_ids"], 1)[0], beta)
	ptExpect(t, m.do("GET", at, nil), http.StatusNotFound)
	ptExpect(t, m.do("GET", bt, nil), http.StatusOK)
	ptEq(t, "revoked timer", ptExpect(t, m.do("GET", "/api/v1/timer", nil), http.StatusOK).JSON(t)["timer"], nil)
	ptExpect(t, m.do("POST", "/api/v1/timer/stop", map[string]any{"timer_id": timer}), http.StatusNotFound)
	var state string
	if err := app.pool.QueryRow(context.Background(), "SELECT state FROM task_timers WHERE id=$1", timer).Scan(&state); err != nil {
		t.Fatal(err)
	}
	ptEq(t, "discarded unlogged timer", state, "discarded")
	ptExpect(t, c.do("PUT", accessPath, map[string]any{"access_scope": "projects", "project_ids": []string{}}), http.StatusOK)
	ptLen(t, "revoked all", ptExpect(t, m.do("GET", base+"/projects", nil), http.StatusOK).JSON(t)["projects"], 0)
	ptLen(t, "no search results", ptExpect(t, m.do("GET", base+"/tasks", nil), http.StatusOK).JSON(t)["tasks"], 0)
	ptExpect(t, c.do("PUT", accessPath, map[string]string{"access_scope": "workspace"}), http.StatusOK)
	ptLen(t, "full access restored", ptExpect(t, m.do("GET", base+"/projects", nil), http.StatusOK).JSON(t)["projects"], 2)
	ptExpect(t, c.do("PATCH", base+"/members/"+member.ID.String(), map[string]string{"role": "admin"}), http.StatusOK)
	ptExpect(t, g.do("DELETE", base+"/members/"+guest.ID.String(), nil), http.StatusNoContent)
}
