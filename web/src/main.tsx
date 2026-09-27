import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import { App } from "./App";
import { LocaleProvider } from "./context/LocaleContext";
import { ThemeProvider } from "./context/ThemeContext";
import { ToastProvider } from "./context/ToastContext";
import { PWAInit } from "./pwa/PWAInit";
import "./styles/global.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <HelmetProvider>
      <ThemeProvider>
        <LocaleProvider>
          <ToastProvider>
            <PWAInit />
            <App />
          </ToastProvider>
        </LocaleProvider>
      </ThemeProvider>
    </HelmetProvider>
  </StrictMode>,
);
