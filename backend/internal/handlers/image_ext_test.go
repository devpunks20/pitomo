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
		{"heif", append([]byte{0, 0, 0, 0}, []byte("ftypheif")...), ".heic"},
		{"mif1", append([]byte{0, 0, 0, 0}, []byte("ftypmif1")...), ".heic"},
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

func TestDetectImageExtFromMagic(t *testing.T) {
	cases := []struct {
		name string
		data []byte
		want string
	}{
		{"jpeg", []byte{0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10}, ".jpg"},
		{"png", []byte{0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a}, ".png"},
		{"gif", []byte("GIF89a............"), ".gif"},
		{"webp", []byte("RIFF\x00\x00\x00\x00WEBP"), ".webp"},
		{"heic", append([]byte{0, 0, 0, 0}, []byte("ftypheic")...), ".heic"},
	}
	for _, tc := range cases {
		ext, ok := detectImageExt(bytes.NewReader(tc.data), "photo.bin", "application/octet-stream")
		if !ok || ext != tc.want {
			t.Fatalf("%s: got %q %v want %q", tc.name, ext, ok, tc.want)
		}
	}

	ext, ok := detectImageExt(bytes.NewReader([]byte("not-an-image")), "notes.txt", "text/plain")
	if ok || ext != "" {
		t.Fatalf("rejected type: got %q %v", ext, ok)
	}
}
