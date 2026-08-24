import { getAnalyticsIds, isMetrikaEnabled } from "./config";

declare global {
  interface Window {
    ym?: (id: number | string, method: string, ...args: unknown[]) => void;
  }
}

let metrikaReady = false;

export function initMetrika(): void {
  if (typeof window === "undefined" || metrikaReady || !isMetrikaEnabled()) return;

  const { yandexMetrikaId } = getAnalyticsIds();
  const counterId = Number(yandexMetrikaId);
  if (!Number.isFinite(counterId) || counterId <= 0) return;

  // Official stub before tag.js loads
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (function (m: any, e: Document, t: string, r: string, i: string) {
    m[i] =
      m[i] ||
      function (...args: unknown[]) {
        (m[i].a = m[i].a || []).push(args);
      };
    m[i].l = Date.now();
    for (let j = 0; j < e.scripts.length; j++) {
      if (e.scripts[j].src === r) return;
    }
    const k = e.createElement(t) as HTMLScriptElement;
    k.async = true;
    k.src = r;
    const s = e.getElementsByTagName(t)[0];
    s?.parentNode?.insertBefore(k, s);
  })(window, document, "script", "https://mc.yandex.ru/metrika/tag.js", "ym");

  window.ym?.(counterId, "init", {
    clickmap: true,
    trackLinks: true,
    accurateTrackBounce: true,
    webvisor: true,
  });

  metrikaReady = true;
}

export function metrikaHit(path: string): void {
  if (!metrikaReady || !window.ym || !isMetrikaEnabled()) return;
  const { yandexMetrikaId } = getAnalyticsIds();
  window.ym(yandexMetrikaId, "hit", path);
}

export function metrikaReachGoal(goal: string, params?: Record<string, string | number | boolean>): void {
  if (!metrikaReady || !window.ym || !isMetrikaEnabled()) return;
  const { yandexMetrikaId } = getAnalyticsIds();
  window.ym(yandexMetrikaId, "reachGoal", goal, params);
}
