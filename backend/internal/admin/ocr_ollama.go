package admin

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"
)

type ollamaPullRequest struct {
	Model string `json:"model"`
}

type ollamaPullProgress struct {
	Status    string  `json:"status"`
	Digest    string  `json:"digest,omitempty"`
	Total     int64   `json:"total,omitempty"`
	Completed int64   `json:"completed,omitempty"`
	Percent   float64 `json:"percent,omitempty"`
	Error     string  `json:"error,omitempty"`
}

func (h *Handler) getOllamaTagsHandler(w http.ResponseWriter, r *http.Request) {
	cfg, err := h.settings.GetOCR(r.Context())
	if err != nil {
		writeDetail(w, http.StatusInternalServerError, err.Error())
		return
	}
	baseURL := strings.TrimRight(cfg.Ollama.BaseURL, "/")
	if baseURL == "" {
		writeError(w, http.StatusBadRequest, "ollama_unavailable", "ollama base_url not configured")
		return
	}

	client := &http.Client{Timeout: 8 * time.Second}
	req, err := http.NewRequestWithContext(r.Context(), http.MethodGet, baseURL+"/api/tags", nil)
	if err != nil {
		writeDetail(w, http.StatusInternalServerError, err.Error())
		return
	}
	resp, err := client.Do(req)
	if err != nil {
		writeError(w, http.StatusBadGateway, "ollama_unreachable", err.Error())
		return
	}
	defer resp.Body.Close()
	body, _ := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	if resp.StatusCode != http.StatusOK {
		writeError(w, http.StatusBadGateway, "ollama_error",
			fmt.Sprintf("ollama /api/tags status %d: %s", resp.StatusCode, strings.TrimSpace(string(body))))
		return
	}

	var tags any
	if err := json.Unmarshal(body, &tags); err != nil {
		writeDetail(w, http.StatusBadGateway, "invalid ollama tags response")
		return
	}
	writeJSON(w, http.StatusOK, tags)
}

func (h *Handler) postOllamaPullHandler(w http.ResponseWriter, r *http.Request) {
	var body ollamaPullRequest
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeError(w, http.StatusBadRequest, "invalid_body", "invalid JSON body")
		return
	}
	model := strings.TrimSpace(body.Model)
	if model == "" {
		writeError(w, http.StatusBadRequest, "validation_error", "model required")
		return
	}

	cfg, err := h.settings.GetOCR(r.Context())
	if err != nil {
		writeDetail(w, http.StatusInternalServerError, err.Error())
		return
	}
	baseURL := strings.TrimRight(cfg.Ollama.BaseURL, "/")
	if baseURL == "" {
		writeError(w, http.StatusBadRequest, "ollama_unavailable", "ollama base_url not configured")
		return
	}

	flusher, ok := w.(http.Flusher)
	if !ok {
		writeError(w, http.StatusInternalServerError, "streaming_unsupported", "streaming unsupported")
		return
	}

	w.Header().Set("Content-Type", "application/x-ndjson")
	w.Header().Set("Cache-Control", "no-cache")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.WriteHeader(http.StatusOK)
	writeNDJSONLine(w, flusher, map[string]any{"phase": "start", "model": model})

	ctx, cancel := context.WithTimeout(r.Context(), 45*time.Minute)
	defer cancel()

	installed, err := ollamaModelInstalled(ctx, baseURL, model)
	if err != nil {
		writeNDJSONLine(w, flusher, map[string]any{
			"phase":   "error",
			"model":   model,
			"message": err.Error(),
		})
		return
	}
	if installed {
		writeNDJSONLine(w, flusher, map[string]any{
			"phase":   "done",
			"model":   model,
			"message": fmt.Sprintf("already installed: %s", model),
		})
		return
	}

	err = pullOllamaModel(ctx, baseURL, model, func(p ollamaPullProgress) {
		ev := map[string]any{
			"phase":     "progress",
			"model":     model,
			"status":    p.Status,
			"digest":    p.Digest,
			"total":     p.Total,
			"completed": p.Completed,
			"percent":   p.Percent,
		}
		if p.Error != "" {
			ev["phase"] = "error"
			ev["message"] = p.Error
		}
		writeNDJSONLine(w, flusher, ev)
	})
	if err != nil {
		writeNDJSONLine(w, flusher, map[string]any{
			"phase":   "error",
			"model":   model,
			"message": err.Error(),
		})
		return
	}

	writeNDJSONLine(w, flusher, map[string]any{
		"phase":   "done",
		"model":   model,
		"message": fmt.Sprintf("pulled %s", model),
	})
}

func writeNDJSONLine(w http.ResponseWriter, flusher http.Flusher, v any) {
	_ = json.NewEncoder(w).Encode(v)
	flusher.Flush()
}

func ollamaModelInstalled(ctx context.Context, baseURL, model string) (bool, error) {
	client := &http.Client{Timeout: 8 * time.Second}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, baseURL+"/api/tags", nil)
	if err != nil {
		return false, err
	}
	resp, err := client.Do(req)
	if err != nil {
		return false, fmt.Errorf("ollama unreachable: %w", err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(io.LimitReader(resp.Body, 4<<10))
		return false, fmt.Errorf("ollama /api/tags status %d: %s", resp.StatusCode, strings.TrimSpace(string(body)))
	}
	var tags struct {
		Models []struct {
			Name string `json:"name"`
		} `json:"models"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&tags); err != nil {
		return false, err
	}
	want := strings.ToLower(strings.TrimSpace(model))
	for _, m := range tags.Models {
		got := strings.ToLower(strings.TrimSpace(m.Name))
		if got == want || strings.HasPrefix(got, want+"-") {
			return true, nil
		}
	}
	return false, nil
}

func pullOllamaModel(ctx context.Context, baseURL, model string, onProgress func(ollamaPullProgress)) error {
	payload, err := json.Marshal(map[string]any{
		"name":   model,
		"stream": true,
	})
	if err != nil {
		return err
	}
	client := &http.Client{Timeout: 45 * time.Minute}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, baseURL+"/api/pull", bytes.NewReader(payload))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")
	resp, err := client.Do(req)
	if err != nil {
		return fmt.Errorf("ollama pull %s: %w", model, err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
		msg := strings.TrimSpace(string(body))
		if msg == "" {
			msg = resp.Status
		}
		return fmt.Errorf("ollama pull %s: %s", model, msg)
	}
	return readOllamaPullStream(resp.Body, onProgress)
}

func readOllamaPullStream(r io.Reader, onProgress func(ollamaPullProgress)) error {
	sc := bufio.NewScanner(r)
	buf := make([]byte, 0, 64*1024)
	sc.Buffer(buf, 1024*1024)
	var lastErr string
	for sc.Scan() {
		line := bytes.TrimSpace(sc.Bytes())
		if len(line) == 0 {
			continue
		}
		var ev ollamaPullProgress
		if err := json.Unmarshal(line, &ev); err != nil {
			continue
		}
		if ev.Error != "" {
			lastErr = ev.Error
			onProgress(ev)
			return fmt.Errorf("ollama pull: %s", ev.Error)
		}
		if ev.Total > 0 {
			ev.Percent = float64(ev.Completed) * 100 / float64(ev.Total)
			if ev.Percent > 100 {
				ev.Percent = 100
			}
		}
		onProgress(ev)
		if strings.EqualFold(ev.Status, "success") {
			return nil
		}
	}
	if err := sc.Err(); err != nil {
		return fmt.Errorf("ollama pull stream: %w", err)
	}
	if lastErr != "" {
		return fmt.Errorf("ollama pull: %s", lastErr)
	}
	return nil
}
