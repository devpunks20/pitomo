package middleware

import (
	"context"
	"net/http"
	"strings"

	"github.com/go-rshok/pitomo/backend/internal/apperrors"
	"github.com/go-rshok/pitomo/backend/internal/auth"
)

type contextKey string

const UserIDKey contextKey = "userID"
const SessionIDKey contextKey = "sessionID"

func JWT(tokens *auth.TokenService) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			header := r.Header.Get("Authorization")
			if !strings.HasPrefix(header, "Bearer ") {
				apperrors.Write(w, http.StatusUnauthorized, apperrors.CodeUnauthorized)
				return
			}
			tokenStr := strings.TrimPrefix(header, "Bearer ")
			claims, err := tokens.Parse(tokenStr, "access")
			if err != nil {
				apperrors.Write(w, http.StatusUnauthorized, apperrors.CodeUnauthorized)
				return
			}
			userID, ok := claims["sub"].(float64)
			if !ok {
				apperrors.Write(w, http.StatusUnauthorized, apperrors.CodeUnauthorized)
				return
			}
			sessionID, _ := claims["sid"].(string)
			ctx := context.WithValue(r.Context(), UserIDKey, int64(userID))
			ctx = context.WithValue(ctx, SessionIDKey, sessionID)
			next.ServeHTTP(w, r.WithContext(ctx))
		})
	}
}

func InternalToken(expected string) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			token := r.Header.Get("X-Internal-Token")
			if token == "" || token != expected {
				apperrors.Write(w, http.StatusUnauthorized, apperrors.CodeUnauthorized)
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}

func UserIDFromContext(ctx context.Context) int64 {
	v, _ := ctx.Value(UserIDKey).(int64)
	return v
}
