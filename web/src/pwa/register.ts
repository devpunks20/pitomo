import { registerSW } from "virtual:pwa-register";

type RefreshHandler = () => void;

let applyUpdate: ((reloadPage?: boolean) => Promise<void>) | undefined;

export function initPWA(onNeedRefresh?: RefreshHandler) {
  if (!import.meta.env.PROD) return;

  applyUpdate = registerSW({
    immediate: true,
    onNeedRefresh() {
      onNeedRefresh?.();
    },
  });
}

export function reloadWithPWAUpdate() {
  void applyUpdate?.(true);
}

export function isStandaloneDisplay(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function isIOS(): boolean {
  if (typeof navigator === "undefined") return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent);
}
