import { useEffect } from "react";
import { useLocale } from "../context/LocaleContext";
import { useToast } from "../context/ToastContext";
import { initPWA, reloadWithPWAUpdate } from "./register";

export function PWAInit() {
  const { tr } = useLocale();
  const { showNotice } = useToast();

  useEffect(() => {
    initPWA(() => {
      showNotice({
        key: "pwa-update",
        title: tr("pwa_update_ready"),
        message: tr("pwa_update_action"),
        persistent: true,
        onClick: reloadWithPWAUpdate,
      });
    });
  }, [showNotice, tr]);

  return null;
}
