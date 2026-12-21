package httpapi

import (
	"bytes"
	"context"
	"encoding/base64"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/maruf-pfc/trestle/internal/projects"
	"github.com/maruf-pfc/trestle/internal/securestore"
)

func integrationTestKey(t *testing.T, b byte) *securestore.Key {
	t.Helper()
	key, err := securestore.Parse(base64.StdEncoding.EncodeToString(bytes.Repeat([]byte{b}, 32)))
	if err != nil {
		t.Fatal(err)
	}
	return key
}

func TestIntegrationCredentialProtectionAndRotation(t *testing.T) {
	app := newApp(t)
	_, ws := ptBootstrap(app, "owner", "test-pass-word", "Owner", "Workspace", "workspace")
	c := app.login("owner", "test-pass-word")
	base := fmt.Sprintf("/api/v1/workspaces/%s/projects", ws)
	project := uuid.MustParse(ptExpect(t, c.do("POST", base, map[string]any{"name": "Alpha", "slug": "alpha", "key": "ALPHA"}), http.StatusCreated).JSON(t)["id"].(string))
	endpoint := base + "/" + project.String() + "/integrations"
	ctx := context.Background()
	const slack = "https://hooks.slack.com/services/TEAM/BOT/FAKESECRET"
	const discord = "https://discord.com/api/webhooks/123/fake-secret"
	key, replacement, wrong := integrationTestKey(t, 1), integrationTestKey(t, 2), integrationTestKey(t, 3)
	setKey := func(k *securestore.Key) {
		app.cfg.IntegrationKey = k
		app.handler = Router(app.pool, 2*time.Second, app.cfg, testAssets)
	}
	secrets := func() map[string]string {
		t.Helper()
		items, err := projects.ListIntegrations(ctx, app.pool, ws, project)
		if err != nil {
			t.Fatal(err)
		}
		values := map[string]string{}
		for _, item := range items {
			values[item.Provider] = item.Secret
		}
		return values
	}
	check := func(k *securestore.Key, provider, value, plain string) {
		t.Helper()
		if !securestore.IsProtected(value) || strings.Contains(value, plain) {
			t.Fatal("stored credential is not encrypted")
		}
		if got, err := k.Open(value, projects.IntegrationCredentialAAD(ws, project, provider)); err != nil || got != plain {
			t.Fatal("stored credential did not decrypt", err)
		}
	}
	setKey(key)
	response := ptExpect(t, c.do("PUT", endpoint+"/slack", map[string]any{"secret": slack}), http.StatusOK)
	first := secrets()["slack"]
	check(key, "slack", first, slack)
	for _, body := range []string{string(response.Body), string(ptExpect(t, c.do("GET", endpoint, nil), http.StatusOK).Body)} {
		if strings.Contains(body, slack) || strings.Contains(body, first) || strings.Contains(body, "secret\"") {
			t.Fatal("integration API leaked a credential")
		}
	}
	setKey(nil)
	ptExpect(t, c.do("PUT", endpoint+"/slack", map[string]any{"secret": slack}), http.StatusConflict)
	if secrets()["slack"] != first {
		t.Fatal("encrypted credential was downgraded")
	}
	result := ptExpect(t, c.do("POST", endpoint+"/slack/test", nil), http.StatusBadGateway)
	if strings.Contains(string(result.Body), slack) || strings.Contains(string(result.Body), first) || !strings.Contains(string(result.Body), "verify the encryption key") {
		t.Fatal("missing key did not fail safely")
	}
	rateLimited := ptExpect(t, c.do("POST", endpoint+"/slack/test", nil), http.StatusTooManyRequests)
	if rateLimited.Header.Get("Retry-After") != "5" {
		t.Fatal("retry header absent")
	}
	// Legacy writes remain supported until protection is enabled.
	ptExpect(t, c.do("PUT", endpoint+"/discord", map[string]any{"secret": discord}), http.StatusOK)
	if secrets()["discord"] != discord {
		t.Fatal("legacy credential changed")
	}
	// The plaintext discord row sorts before the encrypted slack row. A wrong
	// key must roll back even the plaintext work performed before failure.
	if count, err := projects.ProtectIntegrationCredentials(ctx, app.pool, wrong, nil); err == nil || count != 0 {
		t.Fatal("wrong key unexpectedly succeeded")
	}
	if got := secrets(); got["discord"] != discord || got["slack"] != first {
		t.Fatal("partial migration committed")
	}
	if count, err := projects.ProtectIntegrationCredentials(ctx, app.pool, key, nil); err != nil || count != 1 {
		t.Fatalf("legacy migration: count=%d err=%v", count, err)
	}
	check(key, "discord", secrets()["discord"], discord)
	if count, err := projects.ProtectIntegrationCredentials(ctx, app.pool, key, nil); err != nil || count != 0 {
		t.Fatalf("migration must be idempotent: count=%d err=%v", count, err)
	}
	if count, err := projects.ProtectIntegrationCredentials(ctx, app.pool, replacement, key); err != nil || count != 2 {
		t.Fatalf("rotation: count=%d err=%v", count, err)
	}
	got := secrets()
	check(replacement, "slack", got["slack"], slack)
	check(replacement, "discord", got["discord"], discord)
	if _, err := key.Open(got["slack"], projects.IntegrationCredentialAAD(ws, project, "slack")); !errors.Is(err, securestore.ErrDecrypt) {
		t.Fatal("old key still decrypts rotated credential")
	}
	if count, err := projects.ProtectIntegrationCredentials(ctx, app.pool, replacement, nil); err != nil || count != 0 {
		t.Fatalf("rotation rerun: count=%d err=%v", count, err)
	}
}

func TestIntegrationTestCooldownAndTopicChange(t *testing.T) {
	app := newApp(t)
	_, ws := ptBootstrap(app, "owner", "test-pass-word", "Owner", "Workspace", "workspace")
	c := app.login("owner", "test-pass-word")
	base := fmt.Sprintf("/api/v1/workspaces/%s/projects", ws)
	project := uuid.MustParse(ptExpect(t, c.do("POST", base, map[string]any{"name": "Alpha", "slug": "alpha", "key": "ALPHA"}), http.StatusCreated).JSON(t)["id"].(string))
	ctx := context.Background()
	old := projects.Integration{Provider: "telegram", Secret: "123456:abcdefghijklmnopqrstuvwxyz_123456789", ChatID: "-100123", TopicID: "42"}
	if err := projects.SaveIntegration(ctx, app.pool, ws, project, old); err != nil {
		t.Fatal(err)
	}
	var claims atomic.Int32
	var wg sync.WaitGroup
	for range 12 {
		wg.Go(func() {
			claimed, err := projects.ClaimIntegrationTest(ctx, app.pool, ws, project, old)
			if err != nil {
				t.Error("claim", err)
			} else if claimed {
				claims.Add(1)
			}
		})
	}
	wg.Wait()
	if claims.Load() != 1 {
		t.Fatalf("expected one claim; got %d", claims.Load())
	}
	changed := old
	changed.TopicID = "43"
	if err := projects.SaveIntegration(ctx, app.pool, ws, project, changed); err != nil {
		t.Fatal(err)
	}
	if err := projects.RecordIntegrationAttempt(ctx, app.pool, ws, project, old, "obsolete error"); err == nil {
		t.Fatal("stale result updated changed topic")
	}
	if claimed, err := projects.ClaimIntegrationTest(ctx, app.pool, ws, project, old); claimed || err != nil {
		t.Fatal("stale configuration claimed another test", err)
	}
	items, err := projects.ListIntegrations(ctx, app.pool, ws, project)
	if err != nil || len(items) != 1 || items[0].LastError != "" || items[0].LastAttemptAt != nil {
		t.Fatal("new topic status was polluted", err)
	}
	if claimed, err := projects.ClaimIntegrationTest(ctx, app.pool, ws, project, changed); !claimed || err != nil {
		t.Fatal("new topic cannot claim test", err)
	}
}
