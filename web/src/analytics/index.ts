import { isGaEnabled, isMetrikaEnabled } from "./config";
import { gaEvent, gaPageView, initGa4 } from "./ga4";
import { initMetrika, metrikaHit, metrikaReachGoal } from "./metrika";

let initialized = false;

/** Load GA4 + Metrika once (browser only). No-op when IDs are empty. */
export function initAnalytics(): void {
  if (typeof window === "undefined" || initialized) return;
  initGa4();
  initMetrika();
  initialized = true;
}

export function trackPageView(path: string): void {
  if (typeof window === "undefined") return;
  if (isGaEnabled()) gaPageView(path);
  if (isMetrikaEnabled()) metrikaHit(path);
}

export function trackEvent(
  name: string,
  params?: Record<string, string | number | boolean>,
): void {
  if (typeof window === "undefined") return;
  if (isGaEnabled()) gaEvent(name, params);
  if (isMetrikaEnabled()) metrikaReachGoal(name, params);
}

export { isGaEnabled, isMetrikaEnabled } from "./config";
