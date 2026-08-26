package client

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"time"
)

type Client struct {
	baseURL string
	token   string
	http    *http.Client
}

func New(baseURL, token string) *Client {
	return &Client{
		baseURL: baseURL,
		token:   token,
		http:    &http.Client{Timeout: 60 * time.Second},
	}
}

type ScanJob struct {
	ID       string `json:"id"`
	FilePath string `json:"file_path"`
	UserID   int64  `json:"user_id"`
}

func (c *Client) Claim(workerID string) (*ScanJob, error) {
	body, _ := json.Marshal(map[string]string{"worker_id": workerID})
	req, err := http.NewRequest(http.MethodPost, c.baseURL+"/internal/scans/claim", bytes.NewReader(body))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-Internal-Token", c.token)
	resp, err := c.http.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode == http.StatusNoContent {
		return nil, nil
	}
	if resp.StatusCode != http.StatusOK {
		b, _ := io.ReadAll(resp.Body)
		return nil, fmt.Errorf("claim failed: %s", string(b))
	}
	var job ScanJob
	if err := json.NewDecoder(resp.Body).Decode(&job); err != nil {
		return nil, err
	}
	return &job, nil
}

func (c *Client) Heartbeat(scanID, workerID string) error {
	body, _ := json.Marshal(map[string]string{"worker_id": workerID})
	req, err := http.NewRequest(http.MethodPost, c.baseURL+"/internal/scans/"+scanID+"/heartbeat", bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-Internal-Token", c.token)
	resp, err := c.http.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusNoContent {
		return fmt.Errorf("heartbeat status %d", resp.StatusCode)
	}
	return nil
}

type CompletePayload struct {
	WorkerID     string                   `json:"worker_id"`
	PetHints     map[string]string        `json:"pet_hints"`
	Vaccinations []map[string]string      `json:"vaccinations"`
	Treatments   []map[string]string      `json:"treatments"`
	Pages        []map[string]interface{} `json:"pages"`
}

type OCRSettingsResponse struct {
	ActiveProvider string `json:"active_provider"`
	OpenAI         struct {
		Enabled bool   `json:"enabled"`
		APIKey  string `json:"api_key"`
		Model   string `json:"model"`
	} `json:"openai"`
	Ollama struct {
		Enabled           bool   `json:"enabled"`
		BaseURL           string `json:"base_url"`
		Model             string `json:"model"`
		RecognitionPasses int    `json:"recognition_passes"`
	} `json:"ollama"`
	PaddleOCR struct {
		Enabled bool   `json:"enabled"`
		BaseURL string `json:"base_url"`
	} `json:"paddleocr"`
}

func (c *Client) GetOCRSettings() (*OCRSettingsResponse, error) {
	req, err := http.NewRequest(http.MethodGet, c.baseURL+"/internal/settings/ocr", nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("X-Internal-Token", c.token)
	resp, err := c.http.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		b, _ := io.ReadAll(resp.Body)
		return nil, fmt.Errorf("ocr settings status %d: %s", resp.StatusCode, string(b))
	}
	var settings OCRSettingsResponse
	if err := json.NewDecoder(resp.Body).Decode(&settings); err != nil {
		return nil, err
	}
	return &settings, nil
}

func (c *Client) Complete(scanID, workerID string, payload CompletePayload) error {
	payload.WorkerID = workerID
	body, _ := json.Marshal(payload)
	req, err := http.NewRequest(http.MethodPost, c.baseURL+"/internal/scans/"+scanID+"/complete", bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-Internal-Token", c.token)
	resp, err := c.http.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusNoContent {
		return fmt.Errorf("complete status %d", resp.StatusCode)
	}
	return nil
}

func (c *Client) Fail(scanID, workerID, errMsg string) error {
	body, _ := json.Marshal(map[string]string{"worker_id": workerID, "error": errMsg})
	req, err := http.NewRequest(http.MethodPost, c.baseURL+"/internal/scans/"+scanID+"/fail", bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-Internal-Token", c.token)
	resp, err := c.http.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusNoContent {
		return fmt.Errorf("fail status %d", resp.StatusCode)
	}
	return nil
}
