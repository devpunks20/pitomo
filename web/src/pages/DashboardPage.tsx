import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "../components/dashboard/AppShell";
import { SeoHead } from "../components/SeoHead";
import { ReminderInboxProvider } from "../context/ReminderInboxContext";
import { HomePage } from "./dashboard/HomePage";
import { PetDetailPage } from "./dashboard/PetDetailPage";
import { PetNewPage } from "./dashboard/PetNewPage";
import { PetsPage } from "./dashboard/PetsPage";
import { ProfilePage } from "./dashboard/ProfilePage";
import { RemindersPage } from "./dashboard/RemindersPage";
import { SettingsPage } from "./dashboard/SettingsPage";

export function DashboardPage() {
  return (
    <>
      <SeoHead title="Кабинет — Pitomo" noindex />
      <ReminderInboxProvider>
      <AppShell>
        <Routes>
          <Route index element={<HomePage />} />
          <Route path="pets" element={<PetsPage />} />
          <Route path="pets/new" element={<PetNewPage />} />
          <Route path="pets/:id" element={<PetDetailPage />} />
          <Route path="reminders" element={<RemindersPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="*" element={<Navigate to="/app" replace />} />
        </Routes>
      </AppShell>
    </ReminderInboxProvider>
    </>
  );
}
