import { getAnalyticsIds, isGaEnabled } from "./config";

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

let gaReady = false;

export function initGa4(): void {
  if (typeof window === "undefined" || gaReady || !isGaEnabled()) return;

  const { gaMeasurementId } = getAnalyticsIds();

  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag(...args: unknown[]) {
    window.dataLayer?.push(args);
  };
  window.gtag("js", new Date());
  window.gtag("config", gaMeasurementId, { send_page_view: false });

  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaMeasurementId)}`;
  document.head.appendChild(script);

  gaReady = true;
}

export function gaPageView(path: string): void {
  if (!gaReady || !window.gtag || !isGaEnabled()) return;
  const { gaMeasurementId } = getAnalyticsIds();
  window.gtag("config", gaMeasurementId, {
    page_path: path,
  });
}

export function gaEvent(name: string, params?: Record<string, string | number | boolean>): void {
  if (!gaReady || !window.gtag || !isGaEnabled()) return;
  window.gtag("event", name, params);
}
