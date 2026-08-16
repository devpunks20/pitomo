package telegram

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestSendMessage(t *testing.T) {
	t.Parallel()

	var got map[string]any
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !strings.HasSuffix(r.URL.Path, "/sendMessage") {
			t.Fatalf("unexpected path: %s", r.URL.Path)
		}
		body, _ := io.ReadAll(r.Body)
		_ = json.Unmarshal(body, &got)
		_ = json.NewEncoder(w).Encode(apiResponse{OK: true})
	}))
	defer srv.Close()

	client := NewClient("TEST_TOKEN")
	client.apiBase = srv.URL + "/bot"

	err := client.SendMessage(context.Background(), 12345, "🐾 test", "HTML")
	if err != nil {
		t.Fatalf("SendMessage: %v", err)
	}
	if got["chat_id"] != float64(12345) {
		t.Fatalf("chat_id = %v", got["chat_id"])
	}
	if got["parse_mode"] != "HTML" {
		t.Fatalf("parse_mode = %v", got["parse_mode"])
	}
}

func TestLoginSuccessMessageContainsLink(t *testing.T) {
	t.Parallel()

	msg := LoginSuccessMessage("https://pitomo.example/")
	if !strings.Contains(msg, "https://pitomo.example/app") {
		t.Fatalf("missing app link: %q", msg)
	}
	if !strings.Contains(msg, "🐾") {
		t.Fatalf("missing themed emoji: %q", msg)
	}
}
