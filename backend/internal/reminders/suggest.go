package reminders

import (
	"strings"
	"time"
	"unicode"
)

func VaccinationTitle(vaccineName string) string {
	name := strings.TrimSpace(vaccineName)
	if name == "" {
		return "Вакцинация"
	}
	return "Вакцинация: " + name
}

func FormatSourceDate(t *time.Time) string {
	if t == nil {
		return ""
	}
	return t.In(time.UTC).Format("2006-01-02")
}

func hasNonEmpty(s string) bool {
	return strings.TrimSpace(s) != ""
}

func containsFold(haystack string, needles ...string) bool {
	h := foldLower(haystack)
	for _, n := range needles {
		if n != "" && strings.Contains(h, foldLower(n)) {
			return true
		}
	}
	return false
}

func foldLower(s string) string {
	return strings.Map(unicode.ToLower, s)
}

// ClassifyTreatment maps a treatment record onto a reminder suggestion type.
// ok is false when the treatment should not produce a suggestion.
func ClassifyTreatment(treatmentType, treatmentName, productName string, administeredAt *time.Time) (reminderType, title string, ok bool) {
	hay := treatmentType + " " + treatmentName
	if containsFold(hay, "deworming", "дегельминт", "гельминт") {
		title = strings.TrimSpace(treatmentName)
		if title == "" {
			title = "Дегельминтизация"
		}
		return "deworming", title, true
	}
	if containsFold(hay, "flea", "tick", "блох", "клещ") {
		title = strings.TrimSpace(treatmentName)
		if title == "" {
			title = "Обработка от блох и клещей"
		}
		return "ectoparasite", title, true
	}

	typ := foldLower(strings.TrimSpace(treatmentType))
	isOther := typ == "" || typ == "other" || typ == "custom" || typ == "иное" || typ == "другое"
	if isOther && hasNonEmpty(productName) && administeredAt != nil {
		title = strings.TrimSpace(treatmentName)
		if title == "" {
			title = strings.TrimSpace(productName)
		}
		return "custom", title, true
	}
	return "", "", false
}
