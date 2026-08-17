package ocr

import "testing"

func TestNeedsVisionLLMLowConfidence(t *testing.T) {
	resp := &PaddleOCRResponse{
		Text: "Name: Rex Species: Dog Microchip: 123456789012345 Vaccine Rabies 01.01.2024 batch ABC123",
		Blocks: []PaddleOCRBlock{
			{Text: "Name: Rex", Confidence: 0.5, Box: [4]float64{0, 0, 100, 20}},
			{Text: "Species: Dog", Confidence: 0.6, Box: [4]float64{0, 25, 100, 45}},
			{Text: "Microchip", Confidence: 0.55, Box: [4]float64{0, 50, 100, 70}},
		},
	}
	if !NeedsVisionLLM(resp) {
		t.Fatal("expected low confidence to trigger vision LLM")
	}
}

func TestNeedsVisionLLMShortText(t *testing.T) {
	resp := &PaddleOCRResponse{
		Text:   "Rex",
		Blocks: []PaddleOCRBlock{{Text: "Rex", Confidence: 0.95, Box: [4]float64{0, 0, 50, 20}}},
	}
	if !NeedsVisionLLM(resp) {
		t.Fatal("expected short text to trigger vision LLM")
	}
}

func TestNeedsVisionLLMHandwritingHeightVariance(t *testing.T) {
	resp := &PaddleOCRResponse{
		Text: "Name: Rex Species: Canine Microchip 123456789012345 Rabies 01.01.2024 Nobivac batch X1234567890",
		Blocks: []PaddleOCRBlock{
			{Text: "Name: Rex", Confidence: 0.92, Box: [4]float64{0, 0, 100, 15}},
			{Text: "handwritten", Confidence: 0.91, Box: [4]float64{0, 20, 100, 55}},
			{Text: "Rabies", Confidence: 0.93, Box: [4]float64{0, 60, 100, 72}},
			{Text: "01.01.2024", Confidence: 0.94, Box: [4]float64{0, 75, 100, 88}},
		},
	}
	if !NeedsVisionLLM(resp) {
		t.Fatal("expected height variance to trigger vision LLM")
	}
}

func TestNeedsVisionLLMGoodPrinted(t *testing.T) {
	resp := &PaddleOCRResponse{
		Text: "Name: Rex\nSpecies: Dog\nBreed: Labrador\nMicrochip: 123456789012345\n01.01.2024 Rabies Nobivac batch LOT123",
		Blocks: []PaddleOCRBlock{
			{Text: "Name: Rex", Confidence: 0.95, Box: [4]float64{0, 0, 100, 18}},
			{Text: "Species: Dog", Confidence: 0.94, Box: [4]float64{0, 22, 100, 40}},
			{Text: "Breed: Labrador", Confidence: 0.93, Box: [4]float64{0, 44, 100, 62}},
			{Text: "Microchip: 123456789012345", Confidence: 0.96, Box: [4]float64{0, 66, 100, 84}},
			{Text: "01.01.2024 Rabies", Confidence: 0.92, Box: [4]float64{0, 88, 100, 106}},
		},
	}
	if NeedsVisionLLM(resp) {
		t.Fatal("expected good printed OCR to skip vision LLM")
	}
}

func TestNeedsVisionLLMSparseBlocks(t *testing.T) {
	blocks := make([]PaddleOCRBlock, 12)
	for i := range blocks {
		blocks[i] = PaddleOCRBlock{
			Text:       "AB",
			Confidence: 0.95,
			Box:        [4]float64{float64(i * 10), 0, float64(i*10 + 8), 18},
		}
	}
	resp := &PaddleOCRResponse{
		Text:   "AB CD EF GH IJ KL MN OP QR ST UV WX YZ 12 34 56 78 90 AB CD EF GH",
		Blocks: blocks,
	}
	if !NeedsVisionLLM(resp) {
		t.Fatal("expected sparse blocks to trigger vision LLM")
	}
}
