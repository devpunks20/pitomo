package ocr

// PaddleOCRProvider is a placeholder for local RapidOCR/PaddleOCR CPU extraction.
type PaddleOCRProvider struct {
	cfg ProviderConfig
}

func NewPaddleOCRProvider(cfg ProviderConfig) *PaddleOCRProvider {
	return &PaddleOCRProvider{cfg: cfg}
}

func (p *PaddleOCRProvider) ExtractPassport(_ string) (*ExtractionResult, error) {
	return emptyResult("PaddleOCR/RapidOCR provider is not fully implemented yet — structured extraction unavailable"), nil
}
