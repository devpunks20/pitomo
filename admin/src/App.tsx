import { Suspense, lazy } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { AuthGate } from "./components/AuthGate";
import { AppShell } from "./components/AppShell";
import { LoginPage } from "./pages/LoginPage";
import { Loader } from "./components/ui/Loader";

const HomePage = lazy(() => import("./pages/HomePage"));
const AnalyticsPage = lazy(() => import("./pages/AnalyticsPage"));
const AiSettingsPage = lazy(() => import("./pages/AiSettingsPage"));
const ResourceListPage = lazy(() => import("./pages/ResourceListPage"));
const RecordPage = lazy(() => import("./pages/RecordPage"));

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/*"
        element={
          <AuthGate>
            <AppShell>
              <Suspense fallback={<Loader layout="block" />}>
                <Routes>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/analytics" element={<AnalyticsPage />} />
                  <Route path="/settings/ai" element={<AiSettingsPage />} />
                  <Route path="/r/:resource" element={<ResourceListPage />} />
                  <Route path="/r/:resource/new" element={<RecordPage />} />
                  <Route path="/r/:resource/:id" element={<RecordPage />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
            </AppShell>
          </AuthGate>
        }
      />
    </Routes>
  );
}
