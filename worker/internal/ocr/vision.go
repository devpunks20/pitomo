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

	"github.com/go-rshok/pitomo/worker/internal/config"
)

type ExtractionResult struct {
	PetHints     map[string]string   `json:"pet_hints"`
	Vaccinations []map[string]string `json:"vaccinations"`
	Treatments   []map[string]string `json:"treatments"`
	RawNotes     string              `json:"raw_notes"`
}

type VisionExtractor struct {
	cfg    *config.Config
	client *http.Client
}

func NewVisionExtractor(cfg *config.Config) *VisionExtractor {
	return &VisionExtractor{
		cfg:    cfg,
		client: &http.Client{Timeout: 120 * time.Second},
	}
}

func (v *VisionExtractor) ExtractPassport(imagePath string) (*ExtractionResult, error) {
	switch strings.ToLower(v.cfg.VisionProvider) {
	case "openai", "":
		return v.extractOpenAI(imagePath)
	default:
		return nil, fmt.Errorf("unsupported vision provider: %s", v.cfg.VisionProvider)
	}
}

func (v *VisionExtractor) extractOpenAI(imagePath string) (*ExtractionResult, error) {
	if v.cfg.OpenAIAPIKey == "" || strings.HasPrefix(v.cfg.OpenAIAPIKey, "your-") {
		return &ExtractionResult{
			PetHints:     map[string]string{"note": "OPENAI_API_KEY not configured"},
			Vaccinations: []map[string]string{},
			Treatments:   []map[string]string{},
			RawNotes:     "stub extraction — configure OPENAI_API_KEY",
		}, nil
	}

	data, err := os.ReadFile(imagePath)
	if err != nil {
		return nil, err
	}
	b64 := base64.StdEncoding.EncodeToString(data)
	mime := "image/jpeg"
	if strings.HasSuffix(strings.ToLower(imagePath), ".png") {
		mime = "image/png"
	}

	prompt := `Extract structured data from this INTERNATIONAL pet passport page image.
The page may contain printed text, handwritten entries, veterinary stickers/labels, and clinic stamps.
Read handwritten text and sticker labels carefully; include every vaccination and treatment record visible on this page.
Return JSON only with keys: pet_hints (object), vaccinations (array of objects), treatments (array of objects), raw_notes (string).
pet_hints may include: name, species, breed, sex, color, microchip, tattoo, owner_name, passport_number, birth_date.
Each vaccination: vaccine_name, product_name, administered_at, batch_number, dose, veterinarian.
Each treatment: treatment_name, product_name, administered_at, active_substance, dose.
Put uncertain readings and any extra details in raw_notes.`

	payload := map[string]any{
		"model": v.cfg.OpenAIVisionModel,
		"messages": []map[string]any{
			{
				"role": "user",
				"content": []map[string]any{
					{"type": "text", "text": prompt},
					{"type": "image_url", "image_url": map[string]string{
						"url": fmt.Sprintf("data:%s;base64,%s", mime, b64),
					}},
				},
			},
		},
		"response_format": map[string]string{"type": "json_object"},
	}
	body, _ := json.Marshal(payload)
	req, err := http.NewRequest(http.MethodPost, strings.TrimRight(v.cfg.OpenAIBaseURL, "/")+"/chat/completions", bytes.NewReader(body))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Authorization", "Bearer "+v.cfg.OpenAIAPIKey)
	req.Header.Set("Content-Type", "application/json")
	resp, err := v.client.Do(req)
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
	var result ExtractionResult
	if err := json.Unmarshal([]byte(apiResp.Choices[0].Message.Content), &result); err != nil {
		result = ExtractionResult{RawNotes: apiResp.Choices[0].Message.Content}
	}
	if result.PetHints == nil {
		result.PetHints = map[string]string{}
	}
	return &result, nil
}
