package ocr

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"strings"
	"time"
)

type OpenAIProvider struct {
	cfg    ProviderConfig
	client *http.Client
}

func NewOpenAIProvider(cfg ProviderConfig) *OpenAIProvider {
	return &OpenAIProvider{
		cfg:    cfg,
		client: &http.Client{Timeout: 120 * time.Second},
	}
}

func (p *OpenAIProvider) ExtractPassport(imagePath string) (*ExtractionResult, error) {
	if p.cfg.OpenAIAPIKey == "" || strings.HasPrefix(p.cfg.OpenAIAPIKey, "your-") {
		return emptyResult("stub extraction — configure OpenAI API key"), nil
	}

	b64, mime, err := encodeImage(imagePath)
	if err != nil {
		return nil, err
	}

	model := p.cfg.OpenAIModel
	if model == "" {
		model = "gpt-4o-mini"
	}

	payload := map[string]any{
		"model": model,
		"messages": []map[string]any{
			{
				"role": "user",
				"content": []map[string]any{
					{"type": "text", "text": extractionPrompt},
					{"type": "image_url", "image_url": map[string]string{
						"url": fmt.Sprintf("data:%s;base64,%s", mime, b64),
					}},
				},
			},
		},
		"response_format": map[string]string{"type": "json_object"},
	}
	body, _ := json.Marshal(payload)
	baseURL := strings.TrimRight(p.cfg.OpenAIBaseURL, "/")
	if baseURL == "" {
		baseURL = "https://api.openai.com/v1"
	}
	req, err := http.NewRequest(http.MethodPost, baseURL+"/chat/completions", bytes.NewReader(body))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Authorization", "Bearer "+p.cfg.OpenAIAPIKey)
	req.Header.Set("Content-Type", "application/json")
	resp, err := p.client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	respBody, _ := io.ReadAll(resp.Body)
	if resp.StatusCode >= 300 {
		return nil, fmt.Errorf("openai status %d: %s", resp.StatusCode, string(respBody))
	}

	var apiResp struct {
		Choices []struct {
			Message struct {
				Content string `json:"content"`
			} `json:"message"`
		} `json:"choices"`
	}
	if err := json.Unmarshal(respBody, &apiResp); err != nil {
		return nil, err
	}
	if len(apiResp.Choices) == 0 {
		return nil, fmt.Errorf("empty openai response")
	}
	return parseExtractionJSON(apiResp.Choices[0].Message.Content)
}

func encodeImage(imagePath string) (b64, mime string, err error) {
	data, err := os.ReadFile(imagePath)
	if err != nil {
		return "", "", err
	}
	mime = "image/jpeg"
	if strings.HasSuffix(strings.ToLower(imagePath), ".png") {
		mime = "image/png"
	}
	return base64.StdEncoding.EncodeToString(data), mime, nil
}

func parseExtractionJSON(content string) (*ExtractionResult, error) {
	var result ExtractionResult
	if err := json.Unmarshal([]byte(content), &result); err != nil {
		result = ExtractionResult{RawNotes: content}
	}
	normalizeResult(&result)
	return &result, nil
}
