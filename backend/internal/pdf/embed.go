package pdf

import (
	"bytes"
	_ "embed"
	"os"
)

//go:embed fonts/DejaVuSans.ttf
var fontRegular []byte

//go:embed fonts/DejaVuSans-Bold.ttf
var fontBold []byte

//go:embed fonts/DejaVuSans-Oblique.ttf
var fontItalic []byte

//go:embed logo.png
var embeddedLogo []byte

const fontFamily = "DejaVu"

func loadLogoPNG() []byte {
	if logoPath != "" {
		if b, err := os.ReadFile(logoPath); err == nil && len(b) > 0 {
			return b
		}
	}
	if len(embeddedLogo) > 0 {
		return embeddedLogo
	}
	return nil
}

func logoReader() *bytes.Reader {
	b := loadLogoPNG()
	if len(b) == 0 {
		return nil
	}
	return bytes.NewReader(b)
}
