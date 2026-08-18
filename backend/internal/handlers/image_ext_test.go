package handlers

import (
	"bytes"
	"testing"
)

func TestExtFromMagic(t *testing.T) {
	cases := []struct {
		name string
		data []byte
		want string
	}{
		{"jpeg", []byte{0xff, 0xd8, 0xff, 0xe0}, ".jpg"},
		{"png", []byte{0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a}, ".png"},
		{"gif", []byte("GIF89a............"), ".gif"},
		{"webp", []byte("RIFF....WEBP...."), ".webp"},
		{"heic", append([]byte{0, 0, 0, 0}, []byte("ftypheic")...), ".heic"},
		{"empty", nil, ""},
	}
	for _, tc := range cases {
		if got := extFromMagic(tc.data); got != tc.want {
			t.Fatalf("%s: got %q want %q", tc.name, got, tc.want)
		}
	}
}

func TestDetectImageExtFromContentType(t *testing.T) {
	ext, ok := detectImageExt(bytes.NewReader([]byte("not-an-image")), "photo", "image/jpeg")
	if !ok || ext != ".jpg" {
		t.Fatalf("got %q %v", ext, ok)
	}
}
