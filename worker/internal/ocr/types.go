package ocr

type ExtractionResult struct {
	PetHints     map[string]string   `json:"pet_hints"`
	Vaccinations []map[string]string `json:"vaccinations"`
	Treatments   []map[string]string `json:"treatments"`
	RawNotes     string              `json:"raw_notes"`
}

// Provider extracts structured passport data from an image file.
type Provider interface {
	ExtractPassport(imagePath string) (*ExtractionResult, error)
}

const DefaultPaddleOCRBaseURL = "http://pitomo-paddleocr:8080"

// PaddleOCRBlock is a single text region from the PaddleOCR service.
type PaddleOCRBlock struct {
	Text       string     `json:"text"`
	Confidence float64    `json:"confidence"`
	Box        [4]float64 `json:"box"` // x1, y1, x2, y2
}

// PaddleOCRResponse is returned by POST /ocr on the PaddleOCR microservice.
type PaddleOCRResponse struct {
	Text   string           `json:"text"`
	Blocks []PaddleOCRBlock `json:"blocks"`
}

// ProviderConfig holds runtime OCR provider settings (from internal API or env fallback).
type ProviderConfig struct {
	ActiveProvider    string
	OpenAIAPIKey      string
	OpenAIBaseURL     string
	OpenAIModel       string
	OllamaBaseURL     string
	OllamaModel       string
	RecognitionPasses int
	PaddleOCRBaseURL  string
}

func emptyResult(note string) *ExtractionResult {
	return &ExtractionResult{
		PetHints:     map[string]string{"note": note},
		Vaccinations: []map[string]string{},
		Treatments:   []map[string]string{},
		RawNotes:     note,
	}
}

func normalizeResult(r *ExtractionResult) {
	if r.PetHints == nil {
		r.PetHints = map[string]string{}
	}
	if r.Vaccinations == nil {
		r.Vaccinations = []map[string]string{}
	}
	if r.Treatments == nil {
		r.Treatments = []map[string]string{}
	}
}

const extractionPrompt = `Extract structured data from this INTERNATIONAL pet passport page image.
The page may contain printed text, handwritten entries, veterinary stickers/labels, and clinic stamps.
Read handwritten text and sticker labels carefully; include every vaccination and treatment record visible on this page.
Return JSON only with keys: pet_hints (object), vaccinations (array of objects), treatments (array of objects), raw_notes (string).
pet_hints may include: name, species, breed, sex, color, microchip, tattoo, owner_name, passport_number, birth_date.
Each vaccination: vaccine_name, product_name, administered_at, batch_number, dose, veterinarian.
Each treatment: treatment_name, product_name, administered_at, active_substance, dose.
Put uncertain readings and any extra details in raw_notes.`
