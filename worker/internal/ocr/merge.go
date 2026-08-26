package ocr

import (
	"strings"
)

const (
	defaultRecognitionPasses = 2
	minRecognitionPasses     = 1
	maxRecognitionPasses     = 8
)

// ClampRecognitionPasses clamps multi-pass OCR count to 1..8 (default 2 when below min).
func ClampRecognitionPasses(n int) int {
	if n < minRecognitionPasses {
		return defaultRecognitionPasses
	}
	if n > maxRecognitionPasses {
		return maxRecognitionPasses
	}
	return n
}

// MergeExtractionResults merges independent OCR passes into one result.
// pet_hints: majority among non-empty values; ties prefer the longest.
// vaccinations/treatments: union with key-based dedupe.
// raw_notes: unique non-empty lines joined.
func MergeExtractionResults(results []*ExtractionResult) *ExtractionResult {
	clean := make([]*ExtractionResult, 0, len(results))
	for _, r := range results {
		if r == nil {
			continue
		}
		normalizeResult(r)
		clean = append(clean, r)
	}
	if len(clean) == 0 {
		return emptyResult("")
	}
	if len(clean) == 1 {
		out := *clean[0]
		normalizeResult(&out)
		return &out
	}

	out := &ExtractionResult{
		PetHints: mergePetHints(clean),
		Vaccinations: dedupeRecords(
			flattenRecords(clean, func(r *ExtractionResult) []map[string]string { return r.Vaccinations }),
			[]string{"vaccine_name", "administered_at", "batch_number"},
		),
		Treatments: dedupeRecords(
			flattenRecords(clean, func(r *ExtractionResult) []map[string]string { return r.Treatments }),
			[]string{"treatment_name", "product_name", "administered_at"},
		),
		RawNotes: mergeRawNotes(clean),
	}
	normalizeResult(out)
	return out
}

func mergePetHints(results []*ExtractionResult) map[string]string {
	keys := map[string]struct{}{}
	for _, r := range results {
		for k := range r.PetHints {
			keys[k] = struct{}{}
		}
	}
	out := make(map[string]string, len(keys))
	for key := range keys {
		counts := map[string]int{}
		order := []string{}
		for _, r := range results {
			v := strings.TrimSpace(r.PetHints[key])
			if v == "" {
				continue
			}
			if _, ok := counts[v]; !ok {
				order = append(order, v)
			}
			counts[v]++
		}
		if len(counts) == 0 {
			continue
		}
		best := order[0]
		bestCount := counts[best]
		for _, v := range order[1:] {
			c := counts[v]
			if c > bestCount || (c == bestCount && len(v) > len(best)) {
				best = v
				bestCount = c
			}
		}
		out[key] = best
	}
	return out
}

func flattenRecords(results []*ExtractionResult, pick func(*ExtractionResult) []map[string]string) []map[string]string {
	out := []map[string]string{}
	for _, r := range results {
		out = append(out, pick(r)...)
	}
	return out
}

func dedupeRecords(records []map[string]string, keyFields []string) []map[string]string {
	seen := map[string]struct{}{}
	out := make([]map[string]string, 0, len(records))
	for _, rec := range records {
		if rec == nil {
			continue
		}
		key := recordKey(rec, keyFields)
		if strings.Trim(key, "|") == "" {
			continue
		}
		if _, ok := seen[key]; ok {
			continue
		}
		seen[key] = struct{}{}
		out = append(out, rec)
	}
	return out
}

func recordKey(rec map[string]string, fields []string) string {
	parts := make([]string, len(fields))
	for i, f := range fields {
		parts[i] = strings.ToLower(strings.TrimSpace(rec[f]))
	}
	return strings.Join(parts, "|")
}

func mergeRawNotes(results []*ExtractionResult) string {
	seen := map[string]struct{}{}
	parts := []string{}
	for _, r := range results {
		note := strings.TrimSpace(r.RawNotes)
		if note == "" {
			continue
		}
		if _, ok := seen[note]; ok {
			continue
		}
		seen[note] = struct{}{}
		parts = append(parts, note)
	}
	return strings.Join(parts, "\n")
}
