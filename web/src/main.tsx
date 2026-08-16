import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { LandingPage } from "./pages/LandingPage";
import "./styles/global.css";

function App() {
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    if (typeof window === "undefined") return "light";
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  return <LandingPage theme={theme} onToggleTheme={() => setTheme((t) => (t === "light" ? "dark" : "light"))} />;
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
