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

	b64, _, err := encodeImage(imagePath)
	if err != nil {
		return nil, err
	}

	model := p.cfg.OllamaModel
	if model == "" {
		model = "qwen2.5vl:3b"
	}

	payload := map[string]any{
		"model":  model,
		"stream": false,
		"format": "json",
		"messages": []map[string]any{
			{
				"role":    "user",
				"content": extractionPrompt,
				"images":  []string{b64},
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
