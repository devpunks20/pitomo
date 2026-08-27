import { getAnalyticsIds, isGaEnabled } from "./config";

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

let gaReady = false;
let scriptLoaded = false;
let pendingPageView: string | null = null;

function sendPageView(path: string): void {
  if (!window.gtag || !isGaEnabled()) return;
  window.gtag("event", "page_view", {
    page_path: path,
    page_location: `${window.location.origin}${path}`,
    page_title: document.title,
  });
}

function flushPendingPageView(): void {
  if (pendingPageView === null) return;
  const path = pendingPageView;
  pendingPageView = null;
  sendPageView(path);
}

export function initGa4(): void {
  if (typeof window === "undefined" || gaReady || !isGaEnabled()) return;

  const { gaMeasurementId } = getAnalyticsIds();

  window.dataLayer = window.dataLayer || [];
  // GA4 gtag.js expects `dataLayer.push(arguments)`, not a rest-params array.
  window.gtag = function gtag() {
    window.dataLayer?.push(arguments);
  };
  window.gtag("js", new Date());
  window.gtag("config", gaMeasurementId, { send_page_view: false });

  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaMeasurementId)}`;
  script.onload = () => {
    scriptLoaded = true;
    flushPendingPageView();
  };
  document.head.appendChild(script);

  gaReady = true;
}

export function gaPageView(path: string): void {
  if (!gaReady || !window.gtag || !isGaEnabled()) return;
  if (!scriptLoaded) {
    pendingPageView = path;
    return;
  }
  sendPageView(path);
}

export function gaEvent(name: string, params?: Record<string, string | number | boolean>): void {
  if (!gaReady || !window.gtag || !isGaEnabled()) return;
  window.gtag("event", name, params);
}
