package telegram

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestSyncWebhookRegistersFreshWebhook(t *testing.T) {
	t.Parallel()

	var calls []string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		calls = append(calls, r.URL.Path)
		_ = r.ParseForm()
		switch {
		case strings.HasSuffix(r.URL.Path, "/deleteWebhook"):
			if r.FormValue("drop_pending_updates") != "" {
				t.Fatalf("unexpected drop_pending_updates on delete: %q", r.FormValue("drop_pending_updates"))
			}
		case strings.HasSuffix(r.URL.Path, "/setWebhook"):
			if got := r.FormValue("url"); got != "https://example.test/api/tg/webhook" {
				t.Fatalf("url = %q", got)
			}
			if got := r.FormValue("secret_token"); got != "secret" {
				t.Fatalf("secret_token = %q", got)
			}
		default:
			t.Fatalf("unexpected path: %s", r.URL.Path)
		}
		_ = json.NewEncoder(w).Encode(apiResponse{OK: true})
	}))
	defer srv.Close()

	client := NewClient("TEST_TOKEN")
	client.apiBase = srv.URL + "/bot"
	ctx := context.Background()

	if err := client.DeleteWebhook(ctx, false); err != nil {
		t.Fatalf("DeleteWebhook: %v", err)
	}
	if err := client.SetWebhook(ctx, "https://example.test/api/tg/webhook", "secret"); err != nil {
		t.Fatalf("SetWebhook: %v", err)
	}
	if len(calls) != 2 {
		t.Fatalf("calls = %v, want 2 requests", calls)
	}
}

func TestSyncWebhookSkipsWithoutToken(t *testing.T) {
	t.Parallel()

	url, err := SyncWebhook(context.Background(), "", "https://example.test", "secret")
	if err != nil {
		t.Fatal(err)
	}
	if url != "" {
		t.Fatalf("url = %q, want empty", url)
	}
}

func TestSyncWebhookRequiresConfig(t *testing.T) {
	t.Parallel()

	if _, err := SyncWebhook(context.Background(), "token", "", "secret"); err == nil {
		t.Fatal("expected error for missing PUBLIC_BASE_URL")
	}
	if _, err := SyncWebhook(context.Background(), "token", "https://example.test", ""); err == nil {
		t.Fatal("expected error for missing webhook secret")
	}
}
