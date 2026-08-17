package admin

import (
	"encoding/json"
	"net/http"
)

type ErrorBody struct {
	Detail string `json:"detail"`
	Code   string `json:"code,omitempty"`
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func writeError(w http.ResponseWriter, status int, code, detail string) {
	writeJSON(w, status, ErrorBody{Detail: detail, Code: code})
}

func writeDetail(w http.ResponseWriter, status int, detail string) {
	writeError(w, status, "", detail)
}
