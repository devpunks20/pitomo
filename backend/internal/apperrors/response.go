package apperrors

import (
	"encoding/json"
	"log"
	"net/http"
)

type ErrorResponse struct {
	Code  string `json:"code"`
	Error string `json:"error,omitempty"`
}

func Write(w http.ResponseWriter, status int, code string) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(ErrorResponse{Code: code})
}

func WriteInternal(w http.ResponseWriter, err error) {
	if err != nil {
		log.Printf("internal error: %v", err)
	}
	Write(w, http.StatusInternalServerError, CodeInternalError)
}
