package httpapi

import (
	"context"
	"encoding/xml"
	"errors"
	"fmt"
	"html"
	"io"
	"log/slog"
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/google/uuid"
	"github.com/maruf-pfc/trestle/internal/identity"
	"github.com/maruf-pfc/trestle/internal/integrations"
	"github.com/maruf-pfc/trestle/internal/projects"
)

func (s *Server) integrationScope(w http.ResponseWriter, r *http.Request, session *AuthenticatedSession) ([]uuid.UUID, projects.Project, bool) {
	ids, _, ok := s.scope(w, r, session, true, "project_id")
	if !ok {
		return nil, projects.Project{}, false
	}
	p, err := projects.GetProject(r.Context(), s.Pool, ids[0], ids[1])
	if err != nil {
		storeError(w, err, "failed to get integration project", "")
		return nil, p, false
	}
	return ids, p, true
}

func (s *Server) listIntegrations(w http.ResponseWriter, r *http.Request, session *AuthenticatedSession) {
	ids, _, ok := s.integrationScope(w, r, session)
	if !ok {
		return
	}
	list, err := projects.ListIntegrations(r.Context(), s.Pool, ids[0], ids[1])
	if err != nil {
		internal(w, "failed to list integrations", err)
		return
	}
	if list == nil {
		list = []projects.Integration{}
	}
	writeJSON(w, http.StatusOK, map[string]any{"integrations": list})
}

func (s *Server) saveIntegration(w http.ResponseWriter, r *http.Request, session *AuthenticatedSession) {
	ids, _, ok := s.integrationScope(w, r, session)
	if !ok {
		return
	}
	var req struct {
		Secret  string `json:"secret"`
		ChatID  string `json:"chat_id"`
		TopicID string `json:"topic_id"`
	}
	if !decodeJSON(w, r, &req) {
		return
	}
	i := projects.Integration{
		Provider: r.PathValue("provider"),
		Secret:   strings.TrimSpace(req.Secret),
		ChatID:   strings.TrimSpace(req.ChatID),
		TopicID:  strings.TrimSpace(req.TopicID),
	}
	if err := integrations.ValidateWithTopic(i.Provider, i.Secret, i.ChatID, i.TopicID); err != nil {
		badRequest(w, err.Error())
		return
	}
	if s.Config.IntegrationKey != nil {
		encrypted, err := s.Config.IntegrationKey.Seal(i.Secret, projects.IntegrationCredentialAAD(ids[0], ids[1], i.Provider))
		if err != nil {
			internal(w, "failed to protect integration credential", errors.New("credential encryption failed"))
			return
		}
		i.Secret = encrypted
	}
	if err := projects.SaveIntegration(r.Context(), s.Pool, ids[0], ids[1], i); err != nil {
		if errors.Is(err, projects.ErrNotFound) {
			notFound(w)
		} else if errors.Is(err, projects.ErrIntegrationProtected) {
			conflict(w, "This integration is encrypted. Ask the instance operator to restore its encryption key before changing it.")
		} else {
			internal(w, "failed to save integration", errors.New("integration storage failed"))
		}
		return
	}
	writeJSON(w, http.StatusOK, i)
}

func (s *Server) deleteIntegration(w http.ResponseWriter, r *http.Request, session *AuthenticatedSession) {
	ids, _, ok := s.integrationScope(w, r, session)
	if !ok {
		return
	}
	if !integrations.ValidProvider(r.PathValue("provider")) {
		badRequest(w, "Unknown integration provider")
		return
	}
	if err := projects.DeleteIntegration(r.Context(), s.Pool, ids[0], ids[1], r.PathValue("provider")); err != nil {
		internal(w, "failed to disconnect integration", err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (s *Server) testIntegration(w http.ResponseWriter, r *http.Request, session *AuthenticatedSession) {
	ids, p, ok := s.integrationScope(w, r, session)
	if !ok {
		return
	}
	if p.Archived {
		conflict(w, "Archived projects do not send notifications")
		return
	}
	list, err := projects.ListIntegrations(r.Context(), s.Pool, ids[0], ids[1])
	if err != nil {
		internal(w, "failed to load integration", err)
		return
	}
	for _, i := range list {
		if i.Provider != r.PathValue("provider") {
			continue
		}
		claimed, err := projects.ClaimIntegrationTest(r.Context(), s.Pool, ids[0], ids[1], i)
		if err != nil {
			internal(w, "failed to reserve integration test", errors.New("integration test reservation failed"))
			return
		}
		if !claimed {
			w.Header().Set("Retry-After", "5")
			writeError(w, http.StatusTooManyRequests, "rate_limited", "Wait five seconds before sending another test")
			return
		}
		err = s.deliverIntegration(r.Context(), ids[0], ids[1], i, "Trestle test notification for "+p.Name+" ("+p.Key+").")
		message := ""
		if err != nil {
			message = err.Error()
		}
		if recordErr := projects.RecordIntegrationAttempt(r.Context(), s.Pool, ids[0], ids[1], i, message); recordErr != nil {
			internal(w, "failed to record integration test", errors.New("integration status storage failed"))
			return
		}
		if err != nil {
			writeError(w, http.StatusBadGateway, "delivery_failed", message)
			return
		}
		writeJSON(w, http.StatusOK, map[string]bool{"sent": true})
		return
	}
	notFound(w)
}

func formatTaskNotification(provider string, p projects.Project, t projects.Task, action, link string) string {
	var header string
	if t.MilestoneTitle != nil && strings.TrimSpace(*t.MilestoneTitle) != "" {
		header = fmt.Sprintf("📋 %s - %s", p.Name, strings.TrimSpace(*t.MilestoneTitle))
	} else {
		header = fmt.Sprintf("📋 %s", p.Name)
	}

	title := strings.TrimSpace(t.Title)
	if title == "" {
		title = t.HumanKey
	}
	if action == "deleted" {
		title = fmt.Sprintf("%s (Deleted)", title)
	}
	titleLine := fmt.Sprintf("📌 Title: %s", title)

	statusName := ""
	if t.StatusName != nil && strings.TrimSpace(*t.StatusName) != "" {
		statusName = strings.TrimSpace(*t.StatusName)
	} else {
		switch strings.ToLower(t.Status) {
		case "started":
			statusName = "In Progress"
		case "completed":
			statusName = "Done"
		case "unstarted":
			statusName = "Todo"
		case "backlog":
			statusName = "Backlog"
		case "cancelled":
			statusName = "Cancelled"
		default:
			if len(t.Status) > 0 {
				statusName = strings.ToUpper(t.Status[:1]) + strings.ToLower(t.Status[1:])
			} else {
				statusName = "Todo"
			}
		}
	}
	statusLine := fmt.Sprintf("🏷 Status: %s", statusName)

	priority := strings.TrimSpace(t.Priority)
	if priority == "" || strings.EqualFold(priority, "none") {
		priority = "None"
	} else {
		priority = strings.ToUpper(priority[:1]) + strings.ToLower(priority[1:])
	}
	priorityLine := fmt.Sprintf("⚡ Priority: %s", priority)

	var assigneeNames []string
	for _, a := range t.Assignees {
		name := strings.TrimSpace(a.DisplayName)
		if name != "" {
			assigneeNames = append(assigneeNames, name)
		}
	}
	var assignedLine string
	if len(assigneeNames) > 0 {
		assignedLine = fmt.Sprintf("👤 Assigned To: %s", notificationExcerpt(strings.Join(assigneeNames, ", "), 200))
	} else {
		assignedLine = "👤 Assigned To: Unassigned"
	}

	var descBlock string
	desc := notificationExcerpt(notificationText(t.Description), 1000)
	if desc != "" {
		descBlock = fmt.Sprintf("\n\n📝 Description:\n%s", desc)
	}

	switch provider {
	case "telegram":
		escHeader := html.EscapeString(header)
		escTitle := html.EscapeString(titleLine)
		escStatus := html.EscapeString(statusLine)
		escPriority := html.EscapeString(priorityLine)
		escAssigned := html.EscapeString(assignedLine)
		var escDesc string
		if desc != "" {
			escDesc = fmt.Sprintf("\n\n📝 Description:\n%s", html.EscapeString(desc))
		}
		body := fmt.Sprintf("%s\n\n%s\n%s\n%s\n%s%s", escHeader, escTitle, escStatus, escPriority, escAssigned, escDesc)
		if link != "" {
			body += fmt.Sprintf("\n\n👉 <a href=\"%s\">Open in Trestle</a>", html.EscapeString(link))
		}
		return body
	case "slack":
		escape := strings.NewReplacer("&", "&amp;", "<", "&lt;", ">", "&gt;").Replace
		body := fmt.Sprintf("%s\n\n%s\n%s\n%s\n%s%s", escape(header), escape(titleLine), escape(statusLine), escape(priorityLine), escape(assignedLine), escape(descBlock))
		if link != "" {
			body += fmt.Sprintf("\n\n👉 <%s|Open in Trestle>", link)
		}
		return body
	default:
		body := fmt.Sprintf("%s\n\n%s\n%s\n%s\n%s%s", header, titleLine, statusLine, priorityLine, assignedLine, descBlock)
		if link != "" {
			body += fmt.Sprintf("\n\n👉 [Open in Trestle](%s)", link)
		}
		return body
	}
}

func notificationExcerpt(text string, limit int) string {
	runes := []rune(text)
	if len(runes) > limit {
		return string(runes[:limit]) + "… (open task for full text)"
	}
	return text
}

// Legacy rich-text descriptions contain HTML. Decode text only; never forward tags or attributes.
func notificationText(source string) string {
	d := xml.NewDecoder(strings.NewReader(source))
	d.Strict = false
	d.AutoClose = xml.HTMLAutoClose
	d.Entity = xml.HTMLEntity
	var out strings.Builder
	skip := 0
	for {
		token, err := d.Token()
		if err == io.EOF {
			break
		}
		if err != nil {
			// Plain Markdown can contain '<' without an HTML tag.
			return strings.TrimSpace(source)
		}
		switch t := token.(type) {
		case xml.StartElement:
			name := strings.ToLower(t.Name.Local)
			if name == "script" || name == "style" {
				skip++
			}
			if skip == 0 && (name == "p" || name == "div" || name == "br" || name == "li") {
				out.WriteByte('\n')
			}
		case xml.EndElement:
			name := strings.ToLower(t.Name.Local)
			if (name == "script" || name == "style") && skip > 0 {
				skip--
			}
		case xml.CharData:
			if skip == 0 {
				out.Write(t)
			}
		}
	}
	return strings.TrimSpace(out.String())
}

// Decrypt only at delivery time. Keep the stored ciphertext on item so the
// attempt update compares the exact configuration that was used.
func (s *Server) deliverIntegration(ctx context.Context, ws, project uuid.UUID, item projects.Integration, text string) error {
	secret, err := s.Config.IntegrationKey.Open(item.Secret, projects.IntegrationCredentialAAD(ws, project, item.Provider))
	if err != nil {
		return errors.New("Stored integration credential is unavailable. Ask the instance operator to verify the encryption key.")
	}
	return integrations.SendWithTopic(ctx, item.Provider, secret, item.ChatID, item.TopicID, text)
}

// shortcut: best-effort delivery has no queue or retry; add an outbox when guaranteed delivery is required.
func (s *Server) notifyTask(r *http.Request, ws, project uuid.UUID, action string, t projects.Task) {
	ctx, cancel := context.WithTimeout(r.Context(), 3*time.Second)
	defer cancel()
	p, err := projects.GetProject(ctx, s.Pool, ws, project)
	if err != nil || p.Archived {
		return
	}
	list, err := projects.ListIntegrations(ctx, s.Pool, ws, project)
	if err != nil || len(list) == 0 {
		return
	}

	var taskURL string
	origin, err := identity.InstanceOrigin(ctx, s.Pool)
	if err == nil && origin != "" {
		taskURL = fmt.Sprintf("%s/#task/%s/%s/%s", origin, ws, project, t.ID)
	}

	var wg sync.WaitGroup
	for _, i := range list {
		wg.Add(1)
		go func(item projects.Integration) {
			defer wg.Done()
			msgText := formatTaskNotification(item.Provider, p, t, action, taskURL)
			message := ""
			if err := s.deliverIntegration(ctx, ws, project, item, msgText); err != nil {
				message = err.Error()
			}
			recordCtx, done := context.WithTimeout(context.WithoutCancel(r.Context()), time.Second)
			err := projects.RecordIntegrationAttempt(recordCtx, s.Pool, ws, project, item, message)
			done()
			if err != nil {
				slog.Warn("could not record project notification result")
			}
		}(i)
	}
	wg.Wait()
}
