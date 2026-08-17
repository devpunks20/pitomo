package ocr

import (
	"bytes"
	"encoding/base64"
	"image"
	"image/jpeg"
	_ "image/png"
	"math"
	"os"
	"strings"

	"golang.org/x/image/draw"
)

const (
	ollamaJPEGQuality   = 85
	ollamaVisionMaxDim  = 1024
	ollamaVisionRetryDim = 768
)

// encodeImageForOllama resizes and compresses passport photos so vision models stay within context limits.
func encodeImageForOllama(imagePath string, maxDim int) (string, error) {
	if maxDim <= 0 {
		maxDim = ollamaVisionMaxDim
	}
	data, err := os.ReadFile(imagePath)
	if err != nil {
		return "", err
	}
	img, _, err := image.Decode(bytes.NewReader(data))
	if err != nil {
		return base64.StdEncoding.EncodeToString(data), nil
	}

	bounds := img.Bounds()
	w, h := bounds.Dx(), bounds.Dy()
	longest := max(w, h)
	if longest > maxDim {
		scale := float64(maxDim) / float64(longest)
		nw := max(1, int(math.Round(float64(w)*scale)))
		nh := max(1, int(math.Round(float64(h)*scale)))
		dst := image.NewRGBA(image.Rect(0, 0, nw, nh))
		draw.CatmullRom.Scale(dst, dst.Bounds(), img, bounds, draw.Over, nil)
		img = dst
	}

	var buf bytes.Buffer
	if err := jpeg.Encode(&buf, img, &jpeg.Options{Quality: ollamaJPEGQuality}); err != nil {
		return "", err
	}
	return base64.StdEncoding.EncodeToString(buf.Bytes()), nil
}

func encodeImage(imagePath string) (b64, mime string, err error) {
	data, err := os.ReadFile(imagePath)
	if err != nil {
		return "", "", err
	}
	mime = "image/jpeg"
	if strings.HasSuffix(strings.ToLower(imagePath), ".png") {
		mime = "image/png"
	}
	return base64.StdEncoding.EncodeToString(data), mime, nil
}
