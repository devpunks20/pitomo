import { useEffect, useState } from "react";
import { useLocale } from "../context/LocaleContext";
import { isIOS, isStandaloneDisplay } from "./register";
import "./InstallPrompt.css";

const DISMISS_KEY = "pitomo-pwa-install-dismiss";

export function InstallPrompt() {
  const { tr } = useLocale();
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(
    () => typeof localStorage !== "undefined" && localStorage.getItem(DISMISS_KEY) === "1",
  );
  const [showIosHint, setShowIosHint] = useState(false);

  useEffect(() => {
    if (isStandaloneDisplay() || dismissed) return;

    if (isIOS()) {
      setShowIosHint(true);
      return;
    }

    const onBip = (e: BeforeInstallPromptEvent) => {
      e.preventDefault();
      setDeferred(e);
      setShowIosHint(false);
    };
    window.addEventListener("beforeinstallprompt", onBip);
    return () => window.removeEventListener("beforeinstallprompt", onBip);
  }, [dismissed]);

  const dismiss = () => {
    setDismissed(true);
    setDeferred(null);
    setShowIosHint(false);
    localStorage.setItem(DISMISS_KEY, "1");
  };

  const install = async () => {
    if (!deferred) return;
    await deferred.prompt();
    await deferred.userChoice;
    setDeferred(null);
    dismiss();
  };

  if (isStandaloneDisplay() || dismissed) return null;
  if (!deferred && !showIosHint) return null;

  return (
    <div className="install-prompt" role="region" aria-label={tr("pwa_install_title")}>
      <div className="install-prompt__text">
        <strong>{tr("pwa_install_title")}</strong>
        <span>{deferred ? tr("pwa_install_desc") : tr("pwa_ios_hint")}</span>
      </div>
      <div className="install-prompt__actions">
        {deferred ? (
          <button type="button" className="btn btn-primary install-prompt__btn" onClick={() => void install()}>
            {tr("pwa_install_action")}
          </button>
        ) : null}
        <button type="button" className="btn btn-secondary install-prompt__btn" onClick={dismiss}>
          {tr("toast_close")}
        </button>
      </div>
    </div>
  );
}
