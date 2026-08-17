package ocr

import (
	"regexp"
	"strings"
)

var (
	reMicrochip = regexp.MustCompile(`(?i)(?:microchip|chip|transponder|ид\.?\s*чипа?)[:\s#]*(\d[\d\s]{13,17}\d)`)
	reChipBare  = regexp.MustCompile(`\b(\d{15})\b`)
	reName      = regexp.MustCompile(`(?i)(?:name|nom|nombre|имя|кличка)[:\s]+([^\n\r,;]{1,40})`)
	reSpecies   = regexp.MustCompile(`(?i)(?:species|espèce|especie|вид)[:\s]+([^\n\r,;]{1,30})`)
	reBreed     = regexp.MustCompile(`(?i)(?:breed|race|raza|порода)[:\s]+([^\n\r,;]{1,40})`)
	reSex       = regexp.MustCompile(`(?i)(?:sex|sexe|пол)[:\s]+(M|F|Male|Female|Самец|Самка|Кобель|Сука)`)
	reColor     = regexp.MustCompile(`(?i)(?:colour|color|couleur|окрас|масть)[:\s]+([A-Za-zА-Яа-яЁё][A-Za-zА-Яа-яЁё\s\-/]{1,30})`)
	rePassport  = regexp.MustCompile(`(?i)(?:passport|passeport|pasaporte|паспорт)[:\s#]*([A-Z0-9][A-Z0-9\-/]{4,20})`)
	reBirthDate = regexp.MustCompile(`(?i)(?:date of birth|d\.?\s*o\.?\s*b\.?|birth|naissance|рожд)[:\s]+(\d{1,2}[./\-]\d{1,2}[./\-]\d{2,4})`)
	reVaccLine  = regexp.MustCompile(`(?i)(\d{1,2}[./\-]\d{1,2}[./\-]\d{2,4})\s+([A-Za-zА-Яа-яЁё][A-Za-zА-Яа-яЁё0-9\s\-/]{2,40})`)
	reBatch     = regexp.MustCompile(`(?i)(?:batch|lot|serie|серия)[:\s#]*([A-Z0-9][A-Z0-9\-]{3,20})`)
	reOwner     = regexp.MustCompile(`(?i)(?:owner|propri[eé]taire|владелец)[:\s]+([A-Za-zА-Яа-яЁё][A-Za-zА-Яа-яЁё\s\-']{2,50})`)
)

func normalizeChip(raw string) string {
	digits := strings.Map(func(r rune) rune {
		if r >= '0' && r <= '9' {
			return r
		}
		return -1
	}, raw)
	if len(digits) == 15 {
		return digits
	}
	return strings.TrimSpace(raw)
}

func firstSubmatch(re *regexp.Regexp, text string) string {
	m := re.FindStringSubmatch(text)
	if len(m) >= 2 {
		return strings.TrimSpace(m[1])
	}
	return ""
}

// ParsePrintedPassport extracts structured pet passport fields from printed OCR text.
func ParsePrintedPassport(text string) *ExtractionResult {
	text = strings.TrimSpace(text)
	result := &ExtractionResult{
		PetHints:     map[string]string{},
		Vaccinations: []map[string]string{},
		Treatments:   []map[string]string{},
	}

	if text == "" {
		result.RawNotes = "no OCR text"
		return result
	}

	setHint := func(key, value string) {
		if value != "" {
			result.PetHints[key] = value
		}
	}

	if chip := firstSubmatch(reMicrochip, text); chip != "" {
		setHint("microchip", normalizeChip(chip))
	} else if chip := firstSubmatch(reChipBare, text); chip != "" {
		setHint("microchip", chip)
	}
	setHint("name", firstSubmatch(reName, text))
	setHint("species", firstSubmatch(reSpecies, text))
	setHint("breed", firstSubmatch(reBreed, text))
	setHint("sex", firstSubmatch(reSex, text))
	setHint("color", firstSubmatch(reColor, text))
	setHint("passport_number", firstSubmatch(rePassport, text))
	setHint("birth_date", firstSubmatch(reBirthDate, text))
	setHint("owner_name", firstSubmatch(reOwner, text))

	for _, line := range strings.Split(text, "\n") {
		line = strings.TrimSpace(line)
		if line == "" {
			continue
		}
		if m := reVaccLine.FindStringSubmatch(line); len(m) >= 3 {
			entry := map[string]string{
				"administered_at": m[1],
				"vaccine_name":    strings.TrimSpace(m[2]),
			}
			if batch := firstSubmatch(reBatch, line); batch != "" {
				entry["batch_number"] = batch
			}
			result.Vaccinations = append(result.Vaccinations, entry)
		}
	}

	result.RawNotes = text
	normalizeResult(result)
	return result
}
