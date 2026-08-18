package pdf

import (
	"bytes"
	"fmt"
	"time"

	"github.com/jung-kurt/gofpdf"

	"github.com/go-rshok/pitomo/backend/internal/models"
)

const (
	colorPrimary  = 124
	colorPrimaryG = 58
	colorPrimaryB = 237
	colorText     = 46
	colorTextG    = 16
	colorTextB    = 101
	colorMuted    = 107
	colorMutedG   = 33
	colorMutedB   = 168
	colorPink     = 249
	colorPinkG    = 168
	colorPinkB    = 212
)

var logoPath = "assets/logo.png"

func SetLogoPath(path string) {
	logoPath = path
}

func GeneratePassport(owner *models.User, pet *models.Pet) ([]byte, error) {
	locale := "ru"
	if owner != nil {
		locale = normalizeLocale(owner.Locale)
	}
	txt := tr(locale)

	pdf := gofpdf.New("P", "mm", "A4", "")
	pdf.SetMargins(15, 15, 15)
	pdf.AddUTF8FontFromBytes(fontFamily, "", fontRegular)
	pdf.AddUTF8FontFromBytes(fontFamily, "B", fontBold)
	pdf.AddUTF8FontFromBytes(fontFamily, "I", fontItalic)
	pdf.SetAutoPageBreak(true, 18)
	pdf.SetFooterFunc(func() {
		pdf.SetY(-14)
		pdf.SetFont(fontFamily, "I", 8)
		pdf.SetTextColor(colorMuted, colorMutedG, colorMutedB)
		pdf.CellFormat(0, 8, fmt.Sprintf("%s · %s", txt.Generated, formatDateTime(locale, time.Now())), "", 0, "C", false, 0, "")
	})
	pdf.AddPage()

	pdf.SetFillColor(colorPrimary, colorPrimaryG, colorPrimaryB)
	pdf.Rect(0, 0, 210, 28, "F")

	drawHeaderLogo(pdf)

	pdf.SetXY(40, 7)
	pdf.SetTextColor(255, 255, 255)
	pdf.SetFont(fontFamily, "B", 16)
	pdf.CellFormat(0, 10, txt.Title, "", 1, "L", false, 0, "")

	pdf.SetXY(40, 15)
	pdf.SetFont(fontFamily, "", 10)
	pdf.SetTextColor(colorPink, colorPinkG, colorPinkB)
	pdf.CellFormat(0, 6, txt.Subtitle, "", 1, "L", false, 0, "")

	pdf.SetY(35)
	pdf.SetTextColor(colorText, colorTextG, colorTextB)

	sectionTitle(pdf, txt.PetInfo)
	petRows := [][]string{
		{txt.Name, pet.Name},
		{txt.Species, localizeSpecies(locale, pet.Species)},
		{txt.Breed, pet.Breed},
		{txt.Sex, localizeSex(locale, pet.Sex)},
		{txt.Color, pet.Color},
		{txt.BirthDate, formatDate(locale, pet.BirthDate)},
		{txt.Age, formatAge(locale, pet.BirthDate)},
		{txt.Weight, formatWeight(locale, pet.WeightKg)},
		{txt.Microchip, pet.Microchip},
		{txt.Tattoo, pet.Tattoo},
		{txt.PassportNo, pet.PassportNumber},
		{txt.Sterilized, yesNo(locale, pet.Sterilized)},
	}
	infoTable(pdf, petRows)

	pdf.Ln(4)
	sectionTitle(pdf, txt.Owner)
	ownerName := ""
	if owner != nil {
		ownerName = ownerDisplayName(owner.FirstName, owner.LastName)
	}
	ownerRows := [][]string{
		{txt.OwnerName, ownerName},
		{txt.Telegram, formatTelegram(owner)},
		{txt.Email, ownerEmail(owner)},
		{txt.BirthDate, ownerBirth(locale, owner)},
	}
	infoTable(pdf, ownerRows)

	if pet.Notes != "" {
		pdf.Ln(4)
		sectionTitle(pdf, txt.Notes)
		pdf.SetFont(fontFamily, "", 10)
		pdf.SetTextColor(colorMuted, colorMutedG, colorMutedB)
		pdf.MultiCell(0, 5, pet.Notes, "", "L", false)
	}

	pdf.Ln(6)
	sectionTitle(pdf, txt.Vaccinations)
	vaccHeaders := []string{txt.Date, txt.Vaccine, txt.Product, txt.Batch, txt.NextDue, txt.Vet, txt.Dose}
	vaccRows := make([][]string, 0, len(pet.Vaccinations))
	for _, v := range pet.Vaccinations {
		vaccRows = append(vaccRows, []string{
			formatDate(locale, v.AdministeredAt),
			v.VaccineName,
			v.ProductName,
			v.BatchNumber,
			formatDate(locale, v.NextDueAt),
			v.Veterinarian,
			v.Dose,
		})
	}
	dataTable(pdf, vaccHeaders, vaccRows, txt.NoRecords)

	pdf.Ln(6)
	sectionTitle(pdf, txt.Treatments)
	treatHeaders := []string{txt.Date, txt.Type, txt.Product, txt.Substance, txt.Dose, txt.NextDue, txt.Vet}
	treatRows := make([][]string, 0, len(pet.Treatments))
	for _, item := range pet.Treatments {
		treatRows = append(treatRows, []string{
			formatDate(locale, item.AdministeredAt),
			localizeTreatmentType(locale, firstNonEmpty(item.TreatmentType, item.TreatmentName)),
			item.ProductName,
			item.ActiveSubstance,
			item.Dose,
			formatDate(locale, item.NextDueAt),
			item.Veterinarian,
		})
	}
	dataTable(pdf, treatHeaders, treatRows, txt.NoRecords)

	if len(pet.Operations) > 0 {
		pdf.Ln(6)
		sectionTitle(pdf, txt.Operations)
		opHeaders := []string{txt.Date, txt.Procedure, txt.Clinic, txt.Notes}
		opRows := make([][]string, 0, len(pet.Operations))
		for _, op := range pet.Operations {
			opRows = append(opRows, []string{
				formatDate(locale, op.OperationDate),
				op.Name,
				op.Clinic,
				op.Notes,
			})
		}
		dataTable(pdf, opHeaders, opRows, txt.NoRecords)
	}

	if err := pdf.Error(); err != nil {
		return nil, err
	}
	var buf bytes.Buffer
	if err := pdf.Output(&buf); err != nil {
		return nil, err
	}
	return buf.Bytes(), nil
}

func drawHeaderLogo(pdf *gofpdf.Fpdf) {
	// Purple mark matches the header; put it on a white badge so it stays visible.
	pdf.SetFillColor(255, 255, 255)
	pdf.RoundedRect(14, 4.5, 19, 19, 4, "1234", "F")

	r := logoReader()
	if r == nil {
		pdf.SetXY(14, 7)
		pdf.SetTextColor(colorPrimary, colorPrimaryG, colorPrimaryB)
		pdf.SetFont(fontFamily, "B", 14)
		pdf.CellFormat(19, 12, "P", "", 0, "C", false, 0, "")
		return
	}
	opt := gofpdf.ImageOptions{ImageType: "PNG", ReadDpi: false}
	info := pdf.RegisterImageOptionsReader("pitomo-logo", opt, r)
	if info == nil || pdf.Error() != nil {
		pdf.SetError(nil)
		pdf.SetXY(14, 7)
		pdf.SetTextColor(colorPrimary, colorPrimaryG, colorPrimaryB)
		pdf.SetFont(fontFamily, "B", 14)
		pdf.CellFormat(19, 12, "P", "", 0, "C", false, 0, "")
		return
	}
	pdf.Image("pitomo-logo", 15.2, 5.7, 16.5, 16.5, false, "", 0, "")
}

func sectionTitle(pdf *gofpdf.Fpdf, title string) {
	pdf.SetFont(fontFamily, "B", 12)
	pdf.SetTextColor(colorPrimary, colorPrimaryG, colorPrimaryB)
	pdf.CellFormat(0, 8, title, "", 1, "L", false, 0, "")
	pdf.SetDrawColor(colorPrimary, colorPrimaryG, colorPrimaryB)
	pdf.Line(15, pdf.GetY(), 195, pdf.GetY())
	pdf.Ln(2)
}

func infoTable(pdf *gofpdf.Fpdf, rows [][]string) {
	pdf.SetFont(fontFamily, "", 10)
	for _, row := range rows {
		if row[1] == "" {
			continue
		}
		pdf.SetTextColor(colorMuted, colorMutedG, colorMutedB)
		pdf.CellFormat(50, 6, row[0], "", 0, "L", false, 0, "")
		pdf.SetTextColor(colorText, colorTextG, colorTextB)
		pdf.CellFormat(0, 6, row[1], "", 1, "L", false, 0, "")
	}
}

func dataTable(pdf *gofpdf.Fpdf, headers []string, rows [][]string, empty string) {
	colW := 180.0 / float64(len(headers))
	pdf.SetFillColor(colorPrimary, colorPrimaryG, colorPrimaryB)
	pdf.SetTextColor(255, 255, 255)
	pdf.SetFont(fontFamily, "B", 7)
	for _, h := range headers {
		pdf.CellFormat(colW, 7, h, "1", 0, "C", true, 0, "")
	}
	pdf.Ln(-1)

	pdf.SetFont(fontFamily, "", 7)
	pdf.SetTextColor(colorText, colorTextG, colorTextB)
	if len(rows) == 0 {
		pdf.SetFillColor(245, 240, 255)
		pdf.CellFormat(180, 7, empty, "1", 1, "C", true, 0, "")
		return
	}
	fill := false
	for _, row := range rows {
		if fill {
			pdf.SetFillColor(245, 240, 255)
		} else {
			pdf.SetFillColor(255, 255, 255)
		}
		for _, cell := range row {
			pdf.CellFormat(colW, 6, truncate(cell, 22), "1", 0, "L", fill, 0, "")
		}
		pdf.Ln(-1)
		fill = !fill
	}
}

func formatTelegram(owner *models.User) string {
	if owner == nil {
		return ""
	}
	if owner.Username != "" {
		return "@" + owner.Username
	}
	if owner.TgID != "" {
		return "ID " + owner.TgID
	}
	return ""
}

func ownerEmail(owner *models.User) string {
	if owner == nil {
		return ""
	}
	return owner.Email
}

func ownerBirth(locale string, owner *models.User) string {
	if owner == nil {
		return ""
	}
	return formatDate(locale, owner.BirthDate)
}

func firstNonEmpty(values ...string) string {
	for _, v := range values {
		if v != "" {
			return v
		}
	}
	return ""
}

func truncate(s string, max int) string {
	r := []rune(s)
	if len(r) <= max {
		return s
	}
	return string(r[:max-1]) + "…"
}
