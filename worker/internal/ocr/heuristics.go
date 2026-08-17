package ocr

import (
	"math"
	"strings"
)

const (
	confidenceThreshold = 0.7
	minTextLength       = 50
	minBlockCount       = 3
	heightCVTThreshold  = 0.35
	sparseCharsPerBlock = 8
)

func avgConfidence(blocks []PaddleOCRBlock) float64 {
	if len(blocks) == 0 {
		return 0
	}
	var sum float64
	for _, b := range blocks {
		sum += b.Confidence
	}
	return sum / float64(len(blocks))
}

func blockHeightCV(blocks []PaddleOCRBlock) float64 {
	if len(blocks) < 2 {
		return 0
	}
	heights := make([]float64, len(blocks))
	for i, b := range blocks {
		heights[i] = math.Max(0, b.Box[3]-b.Box[1])
	}
	mean := 0.0
	for _, h := range heights {
		mean += h
	}
	mean /= float64(len(heights))
	if mean == 0 {
		return 0
	}
	var sumSq float64
	for _, h := range heights {
		d := h - mean
		sumSq += d * d
	}
	return math.Sqrt(sumSq/float64(len(heights))) / mean
}

func sparseTextBlocks(blocks []PaddleOCRBlock, text string) bool {
	if len(blocks) < 2 {
		return false
	}
	totalChars := len(strings.TrimSpace(text))
	if totalChars == 0 {
		return true
	}
	return float64(totalChars)/float64(len(blocks)) < sparseCharsPerBlock
}

// NeedsVisionLLM reports whether OCR quality suggests handwriting or poor extraction
// and a vision LLM (Ollama) should refine structured fields.
func NeedsVisionLLM(resp *PaddleOCRResponse) bool {
	if resp == nil {
		return true
	}
	text := strings.TrimSpace(resp.Text)
	if len(text) < minTextLength {
		return true
	}
	if len(resp.Blocks) < minBlockCount && len(text) < 100 {
		return true
	}
	if len(resp.Blocks) > 0 && avgConfidence(resp.Blocks) < confidenceThreshold {
		return true
	}
	if len(resp.Blocks) >= 2 && blockHeightCV(resp.Blocks) > heightCVTThreshold {
		return true
	}
	if sparseTextBlocks(resp.Blocks, text) {
		return true
	}
	return false
}
