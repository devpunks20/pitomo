package ocr

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestOllamaModelNotFoundFallback(t *testing.T) {
	calls := 0
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		calls++
		var body map[string]any
		_ = json.NewDecoder(r.Body).Decode(&body)
		model, _ := body["model"].(string)

		if model == "qwen2.5vl:7b" {
			w.WriteHeader(http.StatusNotFound)
			_, _ = w.Write([]byte(`{"error":"model 'qwen2.5vl:7b' not found"}`))
			return
		}
		if model == defaultOllamaModel {
			_ = json.NewEncoder(w).Encode(map[string]any{
				"message": map[string]string{
					"content": `{"pet_hints":{"name":"Rex"},"vaccinations":[],"treatments":[],"raw_notes":""}`,
				},
			})
			return
		}
		t.Fatalf("unexpected model %q", model)
	}))
	defer srv.Close()

	p := NewOllamaProvider(ProviderConfig{
		OllamaBaseURL: srv.URL,
		OllamaModel:   "qwen2.5vl:7b",
	})
	result, err := p.ExtractPassport(writeTempImage(t))
	if err != nil {
		t.Fatalf("ExtractPassport: %v", err)
	}
	if calls != 2 {
		t.Fatalf("expected 2 ollama calls, got %d", calls)
	}
	if result.PetHints["name"] != "Rex" {
		t.Fatalf("unexpected pet_hints: %v", result.PetHints)
	}
	if !strings.Contains(result.RawNotes, "qwen2.5vl:7b") || !strings.Contains(result.RawNotes, "fallback") {
		t.Fatalf("expected fallback note in raw_notes, got %q", result.RawNotes)
	}
}

func TestOllamaModelNotFoundNoFallback(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusNotFound)
		_, _ = w.Write([]byte(`{"error":"model 'qwen2.5vl:3b' not found"}`))
	}))
	defer srv.Close()

	p := NewOllamaProvider(ProviderConfig{
		OllamaBaseURL: srv.URL,
		OllamaModel:   defaultOllamaModel,
	})
	_, err := p.ExtractPassport(writeTempImage(t))
	if err == nil {
		t.Fatal("expected error")
	}
	if !strings.Contains(err.Error(), "ollama pull") {
		t.Fatalf("expected pull hint, got %v", err)
	}
}

func TestIsOllamaModelNotFound(t *testing.T) {
	err := fmt.Errorf("ollama status 404: {\"error\":\"model 'qwen2.5vl:7b' not found\"}")
	if !isOllamaModelNotFound(err) {
		t.Fatal("expected model not found")
	}
}
