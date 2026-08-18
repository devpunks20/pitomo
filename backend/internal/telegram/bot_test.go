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
		_ = json.NewEncoder(w).Encode(apiResponse{OK: true, Result: json.RawMessage(`{"message_id": 88}`)})
	}))
	defer srv.Close()

	client := NewClient("TEST_TOKEN")
	client.apiBase = srv.URL + "/bot"

	id, err := client.SendMessage(context.Background(), 12345, "🐾 test", "HTML", nil)
	if err != nil {
		t.Fatalf("SendMessage: %v", err)
	}
	if id != 88 {
		t.Fatalf("message_id = %d", id)
	}
	if got["chat_id"] != float64(12345) {
		t.Fatalf("chat_id = %v", got["chat_id"])
	}
	if got["parse_mode"] != "HTML" {
		t.Fatalf("parse_mode = %v", got["parse_mode"])
	}
	if _, ok := got["reply_markup"]; ok {
		t.Fatalf("reply_markup should be omitted: %v", got["reply_markup"])
	}
}

func TestSendMessageWithReplyMarkup(t *testing.T) {
	t.Parallel()

	var got map[string]any
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		body, _ := io.ReadAll(r.Body)
		_ = json.Unmarshal(body, &got)
		_ = json.NewEncoder(w).Encode(apiResponse{OK: true, Result: json.RawMessage(`{"message_id": 12}`)})
	}))
	defer srv.Close()

	client := NewClient("TEST_TOKEN")
	client.apiBase = srv.URL + "/bot"
	markup := map[string]any{
		"inline_keyboard": [][]map[string]string{{{
			"text": "Прочитать", "callback_data": "rn:7",
		}}},
	}
	id, err := client.SendMessage(context.Background(), 1, "hello", "HTML", markup)
	if err != nil {
		t.Fatalf("SendMessage: %v", err)
	}
	if id != 12 {
		t.Fatalf("message_id = %d", id)
	}
	if got["reply_markup"] == nil {
		t.Fatal("missing reply_markup")
	}
}

func TestAnswerCallbackQuery(t *testing.T) {
	t.Parallel()

	var got map[string]any
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !strings.HasSuffix(r.URL.Path, "/answerCallbackQuery") {
			t.Fatalf("path = %s", r.URL.Path)
		}
		body, _ := io.ReadAll(r.Body)
		_ = json.Unmarshal(body, &got)
		_ = json.NewEncoder(w).Encode(apiResponse{OK: true})
	}))
	defer srv.Close()

	client := NewClient("TEST_TOKEN")
	client.apiBase = srv.URL + "/bot"
	if err := client.AnswerCallbackQuery(context.Background(), "cbq", "Прочитано"); err != nil {
		t.Fatalf("AnswerCallbackQuery: %v", err)
	}
	if got["callback_query_id"] != "cbq" || got["text"] != "Прочитано" {
		t.Fatalf("payload = %#v", got)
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
