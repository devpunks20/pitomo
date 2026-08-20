import { renderToString } from "react-dom/server";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter } from "react-router-dom";
import { LocaleProvider } from "./context/LocaleContext";
import { ThemeProvider } from "./context/ThemeContext";
import { ToastProvider } from "./context/ToastContext";
import { LandingPage } from "./pages/LandingPage";
import "./styles/dashboard.css";
import "./styles/global.css";
import "./styles/mobile.css";
import "./styles/pets.css";
import "./styles/reminders.css";

export async function prerender() {
  const html = renderToString(
    <HelmetProvider>
      <ThemeProvider>
        <LocaleProvider>
          <ToastProvider>
            <MemoryRouter initialEntries={["/"]}>
              <LandingPage />
            </MemoryRouter>
          </ToastProvider>
        </LocaleProvider>
      </ThemeProvider>
    </HelmetProvider>,
  );

  return { html };
}
