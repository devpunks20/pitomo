package ocr

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"
)

const defaultOllamaModel = "qwen2.5vl:3b"

type OllamaProvider struct {
	cfg    ProviderConfig
	client *http.Client
}

func NewOllamaProvider(cfg ProviderConfig) *OllamaProvider {
	// 180s is enough for a single passport page on CPU inference (qwen2.5vl:3b).
	return &OllamaProvider{
		cfg:    cfg,
		client: &http.Client{Timeout: 180 * time.Second},
	}
}

func (p *OllamaProvider) ExtractPassport(imagePath string) (*ExtractionResult, error) {
	baseURL := strings.TrimRight(p.cfg.OllamaBaseURL, "/")
	if baseURL == "" {
		return emptyResult("Ollama base_url not configured"), nil
	}

	b64, err := encodeImageForOllama(imagePath, ollamaVisionMaxDim)
	if err != nil {
		return nil, err
	}

	model := p.cfg.OllamaModel
	if model == "" {
		model = defaultOllamaModel
	}

	passes := ClampRecognitionPasses(p.cfg.RecognitionPasses)
	results := make([]*ExtractionResult, 0, passes)
	var lastErr error

	for i := 0; i < passes; i++ {
		result, err := p.chat(baseURL, model, b64)
		if err != nil && isOllamaContextExceeded(err) {
			smaller, encErr := encodeImageForOllama(imagePath, ollamaVisionRetryDim)
			if encErr == nil {
				result, err = p.chat(baseURL, model, smaller)
			}
		}
		if err != nil && isOllamaModelNotFound(err) && model != defaultOllamaModel {
			fallback, fbErr := p.chat(baseURL, defaultOllamaModel, b64)
			if fbErr != nil {
				return nil, fmt.Errorf(
					"ollama model %q not found (run: docker exec pitomo_ollama ollama pull %s); fallback %q also failed: %v",
					model, model, defaultOllamaModel, fbErr,
				)
			}
			normalizeResult(fallback)
			note := fmt.Sprintf(
				"Ollama model %q not installed — used fallback %q. Pull the selected model: docker exec pitomo_ollama ollama pull %s",
				model, defaultOllamaModel, model,
			)
			if fallback.RawNotes == "" {
				fallback.RawNotes = note
			} else {
				fallback.RawNotes = note + "\n" + fallback.RawNotes
			}
			if fallback.PetHints == nil {
				fallback.PetHints = map[string]string{}
			}
			// Switch remaining passes to the installed fallback model.
			model = defaultOllamaModel
			results = append(results, fallback)
			lastErr = nil
			continue
		}
		if err != nil {
			lastErr = err
			if isOllamaModelNotFound(err) {
				return nil, fmt.Errorf(
					"ollama model %q not found — run: docker exec pitomo_ollama ollama pull %s",
					model, model,
				)
			}
			// Keep successful passes; fail only if none succeed.
			continue
		}
		normalizeResult(result)
		results = append(results, result)
		lastErr = nil
	}

	if len(results) == 0 {
		if lastErr != nil {
			return nil, lastErr
		}
		return nil, fmt.Errorf("ollama multi-pass: no successful passes")
	}
	return MergeExtractionResults(results), nil
}

func (p *OllamaProvider) chat(baseURL, model, imageB64 string) (*ExtractionResult, error) {
	payload := map[string]any{
		"model":  model,
		"stream": false,
		"format": "json",
		"options": map[string]any{
			"num_ctx": 8192,
		},
		"messages": []map[string]any{
			{
				"role":    "user",
				"content": extractionPrompt,
				"images":  []string{imageB64},
			},
		},
	}
	body, _ := json.Marshal(payload)
	req, err := http.NewRequest(http.MethodPost, baseURL+"/api/chat", bytes.NewReader(body))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", "application/json")
	resp, err := p.client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	respBody, _ := io.ReadAll(resp.Body)
	if resp.StatusCode >= 300 {
		return nil, fmt.Errorf("ollama status %d: %s", resp.StatusCode, string(respBody))
	}

	var apiResp struct {
		Message struct {
			Content string `json:"content"`
		} `json:"message"`
	}
	if err := json.Unmarshal(respBody, &apiResp); err != nil {
		return nil, err
	}
	if apiResp.Message.Content == "" {
		return nil, fmt.Errorf("empty ollama response")
	}
	return parseExtractionJSON(apiResp.Message.Content)
}

func isOllamaModelNotFound(err error) bool {
	if err == nil {
		return false
	}
	msg := err.Error()
	return strings.Contains(msg, "status 404") && strings.Contains(msg, "not found")
}

func isOllamaContextExceeded(err error) bool {
	if err == nil {
		return false
	}
	msg := err.Error()
	return strings.Contains(msg, "status 400") &&
		(strings.Contains(msg, "context size") || strings.Contains(msg, "exceed_context_size"))
}
