package ocr

import (
	"fmt"
	"strings"
)

func NewProvider(cfg ProviderConfig) (Provider, error) {
	provider := strings.ToLower(cfg.ActiveProvider)
	if provider == "" {
		provider = "openai"
	}
	switch provider {
	case "openai":
		return NewOpenAIProvider(cfg), nil
	case "ollama":
		return NewOllamaProvider(cfg), nil
	case "paddleocr":
		return NewPaddleOCRProvider(cfg), nil
	default:
		return nil, fmt.Errorf("unsupported vision provider: %s", cfg.ActiveProvider)
	}
}

// Extractor selects a provider per call based on runtime config.
type Extractor struct {
	resolveConfig func() ProviderConfig
}

func NewExtractor(resolveConfig func() ProviderConfig) *Extractor {
	return &Extractor{resolveConfig: resolveConfig}
}

func (e *Extractor) ExtractPassport(imagePath string) (*ExtractionResult, error) {
	cfg := e.resolveConfig()
	provider, err := NewProvider(cfg)
	if err != nil {
		return nil, err
	}
	return provider.ExtractPassport(imagePath)
}
