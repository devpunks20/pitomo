import { ExternalLink, Loader2 } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useRef } from "react";
import { useI18n } from "../i18n";

const BOT_USERNAME = import.meta.env.VITE_TELEGRAM_BOT_USERNAME || "pitomobot";

export function TelegramLogin({
  loginPending,
  loginExpired,
  deeplink,
  onStartLogin,
  onCancel,
  onLabConfirm,
}: {
  loginPending: boolean;
  loginExpired: boolean;
  deeplink: string | null;
  onStartLogin: () => void;
  onCancel: () => void;
  onLabConfirm?: () => void | Promise<void>;
}) {
  const { t } = useI18n();
  const openedDeeplink = useRef<string | null>(null);

  useEffect(() => {
    if (!loginPending || !deeplink) {
      openedDeeplink.current = null;
      return;
    }
    if (openedDeeplink.current === deeplink) return;
    openedDeeplink.current = deeplink;
    window.open(deeplink, "_blank", "noopener,noreferrer");
  }, [deeplink, loginPending]);

  return (
    <div className="surface p-6 sm:p-8 space-y-6 max-w-md w-full mx-auto">
      <h1 className="font-display text-xl sm:text-2xl font-bold text-center">{t("auth.title")}</h1>

      {!loginPending ? (
        <div className="space-y-4 text-center">
          <p className="text-muted-c text-sm">{t("auth.hint", { bot: BOT_USERNAME })}</p>
          {loginExpired && (
            <p className="text-sm" style={{ color: "var(--warn)" }} role="status">
              {t("auth.expired")}
            </p>
          )}
          <button type="button" onClick={onStartLogin} className="btn-primary w-full">
            {t("auth.button")}
          </button>
        </div>
      ) : (
        <div className="space-y-5 text-center" aria-live="polite">
          <div className="flex items-center justify-center gap-2 text-brand">
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
            <span className="text-sm font-medium">{t("auth.waiting")}</span>
          </div>
          {deeplink && (
            <div className="space-y-4">
              <div className="qr-wrap inline-block mx-auto">
                <QRCodeSVG value={deeplink} size={200} level="M" />
              </div>
              <p className="text-xs text-muted-c">{t("auth.qr_hint")}</p>
              <a
                href={deeplink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 text-sm text-brand min-h-11 px-3 hover:opacity-80"
              >
                {t("auth.open_bot", { bot: BOT_USERNAME })} <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          )}
          {onLabConfirm && (
            <button type="button" onClick={() => void onLabConfirm()} className="btn-primary w-full">
              {t("auth.lab")}
            </button>
          )}
          <button type="button" onClick={onCancel} className="btn-ghost w-full">
            {t("auth.cancel")}
          </button>
        </div>
      )}
    </div>
  );
}
