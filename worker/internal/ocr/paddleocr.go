package ocr

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"mime/multipart"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"
)

// PaddleOCRProvider calls the RapidOCR microservice and optionally falls back to Ollama for handwriting.
type PaddleOCRProvider struct {
	cfg    ProviderConfig
	client *http.Client
}

func NewPaddleOCRProvider(cfg ProviderConfig) *PaddleOCRProvider {
	return &PaddleOCRProvider{
		cfg:    cfg,
		client: &http.Client{Timeout: 180 * time.Second},
	}
}

func (p *PaddleOCRProvider) ExtractPassport(imagePath string) (*ExtractionResult, error) {
	baseURL := strings.TrimRight(p.cfg.PaddleOCRBaseURL, "/")
	if baseURL == "" {
		return emptyResult("PaddleOCR base_url not configured"), nil
	}

	ocrResp, err := p.callOCR(baseURL, imagePath)
	if err != nil {
		ollamaURL := strings.TrimRight(p.cfg.OllamaBaseURL, "/")
		if ollamaURL != "" {
			llmResult, llmErr := NewOllamaProvider(p.cfg).ExtractPassport(imagePath)
			if llmErr != nil {
				return nil, fmt.Errorf("paddleocr: %w; ollama fallback: %v", err, llmErr)
			}
			normalizeResult(llmResult)
			if llmResult.RawNotes == "" {
				llmResult.RawNotes = "PaddleOCR service unavailable — used Ollama fallback"
			} else {
				llmResult.RawNotes = "PaddleOCR service unavailable — used Ollama fallback\n" + llmResult.RawNotes
			}
			return llmResult, nil
		}
		return emptyResult("PaddleOCR service unavailable — configure pitomo-paddleocr or Ollama fallback URL"), nil
	}

	if NeedsVisionLLM(ocrResp) {
		ollamaURL := strings.TrimRight(p.cfg.OllamaBaseURL, "/")
		if ollamaURL == "" {
			result := ParsePrintedPassport(ocrResp.Text)
			result.RawNotes = supplementRawNotes(result.RawNotes, ocrResp.Text)
			return result, nil
		}
		llmResult, llmErr := NewOllamaProvider(p.cfg).ExtractPassport(imagePath)
		if llmErr != nil {
			result := ParsePrintedPassport(ocrResp.Text)
			result.RawNotes = supplementRawNotes(result.RawNotes, ocrResp.Text)
			return result, nil
		}
		normalizeResult(llmResult)
		llmResult.RawNotes = supplementRawNotes(llmResult.RawNotes, ocrResp.Text)
		return llmResult, nil
	}

	return ParsePrintedPassport(ocrResp.Text), nil
}

func supplementRawNotes(primary, ocrText string) string {
	ocrText = strings.TrimSpace(ocrText)
	if ocrText == "" {
		return primary
	}
	if strings.Contains(primary, ocrText) {
		return primary
	}
	if primary == "" {
		return "--- OCR raw ---\n" + ocrText
	}
	return primary + "\n\n--- OCR raw ---\n" + ocrText
}

func (p *PaddleOCRProvider) callOCR(baseURL, imagePath string) (*PaddleOCRResponse, error) {
	file, err := os.Open(imagePath)
	if err != nil {
		return nil, err
	}
	defer file.Close()

	var body bytes.Buffer
	writer := multipart.NewWriter(&body)
	part, err := writer.CreateFormFile("file", filepath.Base(imagePath))
	if err != nil {
		return nil, err
	}
	if _, err := io.Copy(part, file); err != nil {
		return nil, err
	}
	if err := writer.Close(); err != nil {
		return nil, err
	}

	req, err := http.NewRequest(http.MethodPost, baseURL+"/ocr", &body)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", writer.FormDataContentType())

	resp, err := p.client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	respBody, _ := io.ReadAll(resp.Body)
	if resp.StatusCode >= 300 {
		return nil, fmt.Errorf("paddleocr status %d: %s", resp.StatusCode, string(respBody))
	}

	var wire struct {
		Text     string `json:"text"`
		Language string `json:"language"`
		Blocks   []struct {
			Text       string          `json:"text"`
			Confidence float64         `json:"confidence"`
			Box        json.RawMessage `json:"box"`
		} `json:"blocks"`
	}
	if err := json.Unmarshal(respBody, &wire); err != nil {
		return nil, err
	}

	ocrResp := &PaddleOCRResponse{
		Text:   wire.Text,
		Blocks: make([]PaddleOCRBlock, 0, len(wire.Blocks)),
	}
	for _, b := range wire.Blocks {
		ocrResp.Blocks = append(ocrResp.Blocks, PaddleOCRBlock{
			Text:       b.Text,
			Confidence: b.Confidence,
			Box:        normalizeOCRBox(b.Box),
		})
	}
	return ocrResp, nil
}

func normalizeOCRBox(raw json.RawMessage) [4]float64 {
	if len(raw) == 0 {
		return [4]float64{}
	}
	var rect [4]float64
	if err := json.Unmarshal(raw, &rect); err == nil && rect[2] > rect[0] {
		return rect
	}
	var polygon [][]float64
	if err := json.Unmarshal(raw, &polygon); err != nil || len(polygon) == 0 {
		return [4]float64{}
	}
	minX, minY := polygon[0][0], polygon[0][1]
	maxX, maxY := minX, minY
	for _, pt := range polygon {
		if len(pt) < 2 {
			continue
		}
		if pt[0] < minX {
			minX = pt[0]
		}
		if pt[1] < minY {
			minY = pt[1]
		}
		if pt[0] > maxX {
			maxX = pt[0]
		}
		if pt[1] > maxY {
			maxY = pt[1]
		}
	}
	return [4]float64{minX, minY, maxX, maxY}
}
