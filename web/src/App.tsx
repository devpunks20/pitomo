import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AnalyticsRouterListener } from "./components/AnalyticsRouterListener";
import { AuthGate } from "./components/AuthGate";
import { LocaleProvider } from "./context/LocaleContext";
import { ToastProvider } from "./context/ToastContext";
import { AuthPage } from "./pages/AuthPage";
import { DashboardPage } from "./pages/DashboardPage";
import { LandingPage } from "./pages/LandingPage";
import { PrivacyPage } from "./pages/PrivacyPage";
import "./styles/dashboard.css";
import "./styles/pets.css";
import "./styles/reminders.css";
import "./styles/mobile.css";

export function App() {
  return (
    <LocaleProvider>
      <ToastProvider>
        <BrowserRouter>
        <AnalyticsRouterListener />
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/auth" element={<AuthPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route
            path="/app/*"
            element={
              <AuthGate>
                <DashboardPage />
              </AuthGate>
            }
          />
          <Route path="/dashboard" element={<Navigate to="/app" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </BrowserRouter>
      </ToastProvider>
    </LocaleProvider>
  );
}
