import { useEffect, useState, type ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { fetchMe } from "../api/authApi";
import { ApiError } from "../api/client";
import { isAuthenticated, logout, setStoredUser } from "../auth";

export function AuthGate({ children }: { children: ReactNode }) {
  const location = useLocation();
  const [checking, setChecking] = useState(isAuthenticated());

  useEffect(() => {
    if (!isAuthenticated()) {
      setChecking(false);
      return;
    }
    let active = true;
    fetchMe()
      .then((user) => {
        if (active) setStoredUser(user);
      })
      .catch((error: unknown) => {
        if (active && error instanceof ApiError && (error.status === 401 || error.status === 403)) {
          logout();
        }
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (!isAuthenticated()) {
    return <Navigate to="/auth" replace state={{ from: location.pathname }} />;
  }

  if (checking) {
    return (
      <div className="auth-loading">
        <div className="auth-loading__spinner" aria-hidden="true" />
        <p className="muted">Проверяем сессию…</p>
      </div>
    );
  }

  return <>{children}</>;
}
