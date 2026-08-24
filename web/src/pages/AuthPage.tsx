import { useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { trackEvent } from "../analytics";
import { useAuthLabConfirm } from "../api/authApi";
import { PitomoLogo } from "../components/Logo";
import { SeoHead } from "../components/SeoHead";
import { useLocale } from "../context/LocaleContext";
import { useTelegramLogin } from "../hooks/useTelegramLogin";
import { errorCodeToTranslationKey } from "../utils/errors";

export function AuthPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { tr } = useLocale();
  const from = (location.state as { from?: string } | null)?.from || "/app";
  const authLab = useAuthLabConfirm();

  const { state, errorCode, deeplink, startLogin, cancelLogin, labConfirm, isBusy } = useTelegramLogin({
    onSuccess: () => {
      trackEvent("sign_up", { method: "telegram" });
      navigate(from, { replace: true });
    },
  });

  useEffect(() => {
    void startLogin();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on mount
  }, []);

  const errorMessage = errorCode ? tr(errorCodeToTranslationKey(errorCode)) : tr("error_UNKNOWN");

  return (
    <>
      <SeoHead title="Вход — Pitomo" noindex />
      <div className="auth-page">
      <div className="auth-page__inner">
        <Link to="/" className="auth-page__logo" aria-label="Pitomo — на главную">
          <PitomoLogo size={48} />
        </Link>

        <div className="card auth-card">
          <h1 className="auth-card__title">Вход через Telegram</h1>
          <p className="muted auth-card__lead">
            Подтвердите вход в боте Pitomo — мы откроем Telegram в новой вкладке и дождёмся подтверждения.
          </p>

          {state === "idle" && !isBusy ? (
            <button type="button" className="btn btn-primary auth-card__action" onClick={() => void startLogin()}>
              Войти через Telegram
            </button>
          ) : null}

          {state === "loading" ? (
            <div className="auth-card__status">
              <div className="auth-loading__spinner" aria-hidden="true" />
              <p className="muted">Готовим ссылку…</p>
            </div>
          ) : null}

          {state === "waiting" ? (
            <div className="auth-card__status">
              <div className="auth-loading__spinner" aria-hidden="true" />
              <p>Ожидаем подтверждение в Telegram…</p>
              {deeplink ? (
                <a href={deeplink} target="_blank" rel="noopener noreferrer" className="btn btn-secondary">
                  Открыть Telegram снова
                </a>
              ) : null}
              {authLab ? (
                <button type="button" className="btn btn-secondary" onClick={() => void labConfirm()}>
                  Lab confirm (dev)
                </button>
              ) : null}
              <button type="button" className="btn btn-secondary" onClick={cancelLogin}>
                Отмена
              </button>
            </div>
          ) : null}

          {state === "expired" ? (
            <div className="auth-card__status">
              <p className="auth-card__error">{tr("auth_session_expired")}</p>
              <button type="button" className="btn btn-primary" onClick={() => void startLogin()}>
                Повторить вход
              </button>
            </div>
          ) : null}

          {state === "error" ? (
            <div className="auth-card__status">
              <p className="auth-card__error">{errorMessage}</p>
              <button type="button" className="btn btn-primary" onClick={() => void startLogin()}>
                Повторить
              </button>
            </div>
          ) : null}
        </div>

        <Link to="/" className="auth-page__back muted">
          ← На главную
        </Link>
      </div>
    </div>
    </>
  );
}
