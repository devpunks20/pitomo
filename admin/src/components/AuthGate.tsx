import { useQuery } from "@tanstack/react-query";
import { Navigate, useLocation } from "react-router-dom";
import { getMe } from "../api";
import { ApiError } from "../types";
import { clearTokens, isAuthenticated } from "../auth";
import { Loader } from "./ui/Loader";
import { DeniedPage } from "../pages/DeniedPage";

export function AuthGate({ children }: { children: React.ReactNode }) {
  const loc = useLocation();
  const hasToken = isAuthenticated();

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["me"],
    queryFn: getMe,
    retry: false,
    enabled: hasToken,
  });

  if (!hasToken) {
    return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  }

  if (isLoading) {
    return <Loader layout="page" />;
  }

  if (isError) {
    const status = error instanceof ApiError ? error.status : 0;
    if (status === 403) {
      return <DeniedPage />;
    }
    clearTokens();
    return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  }

  if (!data?.is_admin) {
    return <DeniedPage />;
  }

  return <>{children}</>;
}
