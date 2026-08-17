import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  labConfirmLogin,
  pollTgStatus,
  startTgLogin,
  useAuthLabConfirm,
} from "../api";
import { setStoredUser, setTokens, isAuthenticated } from "../auth";
import { BrandWordmark } from "../components/BrandWordmark";
import { TelegramLogin } from "../components/TelegramLogin";
import { useToast } from "../context/ToastContext";
import { useI18n } from "../i18n";

export function LoginPage() {
  const { t } = useI18n();
  const { showError } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from || "/";
  const authLab = useAuthLabConfirm();

  const [loginPending, setLoginPending] = useState(false);
  const [loginExpired, setLoginExpired] = useState(false);
  const [deeplink, setDeeplink] = useState<string | null>(null);
  const tokenRef = useRef<string | null>(null);
  const pollRef = useRef<number | null>(null);
  const loginRequestRef = useRef(0);

  useEffect(() => {
    if (isAuthenticated()) {
      navigate(from, { replace: true });
    }
  }, [from, navigate]);

  const stopPoll = () => {
    if (pollRef.current) {
      window.clearInterval(pollRef.current);
      pollRef.current = null;
    }
  };

  useEffect(
    () => () => {
      loginRequestRef.current += 1;
      stopPoll();
    },
    [],
  );

  const finish = (access: string, refresh: string, user: unknown) => {
    stopPoll();
    setTokens(access, refresh);
    setStoredUser(user);
    navigate(from, { replace: true });
  };

  const onStartLogin = async () => {
    const requestId = ++loginRequestRef.current;
    stopPoll();
    tokenRef.current = null;
    setLoginExpired(false);
    setDeeplink(null);
    setLoginPending(true);
    try {
      const data = await startTgLogin();
      if (requestId !== loginRequestRef.current) return;
      tokenRef.current = data.token;
      setDeeplink(data.deeplink);
      stopPoll();
      pollRef.current = window.setInterval(async () => {
        if (requestId !== loginRequestRef.current || !tokenRef.current) return;
        try {
          const st = await pollTgStatus(tokenRef.current);
          if (requestId !== loginRequestRef.current) return;
          if (st.status === "confirmed" && "access_token" in st) {
            finish(st.access_token, st.refresh_token, st.user);
          } else if (st.status === "expired") {
            stopPoll();
            setLoginPending(false);
            setLoginExpired(true);
            setDeeplink(null);
          }
        } catch {
          /* keep polling */
        }
      }, 2000);
    } catch (e) {
      if (requestId !== loginRequestRef.current) return;
      setLoginPending(false);
      setLoginExpired(true);
      showError(e);
    }
  };

  useEffect(() => {
    void onStartLogin();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- start once on mount
  }, []);

  const onCancel = () => {
    loginRequestRef.current += 1;
    stopPoll();
    setLoginPending(false);
    setDeeplink(null);
    tokenRef.current = null;
  };

  const onLabConfirm = async () => {
    if (!tokenRef.current) return;
    try {
      await labConfirmLogin(tokenRef.current);
      const st = await pollTgStatus(tokenRef.current);
      if (st.status === "confirmed" && "access_token" in st) {
        finish(st.access_token, st.refresh_token, st.user);
      }
    } catch (e) {
      setLoginExpired(true);
      setLoginPending(false);
      setDeeplink(null);
      showError(e);
    }
  };

  return (
    <div className="app-atmosphere min-h-dvh flex flex-col items-center justify-center px-4 py-16 gap-6">
      <a href="#login" className="skip-link">
        Skip
      </a>
      <BrandWordmark size={56} subtitle="Admin" className="animate-fade-up" />
      <div id="login" className="w-full max-w-md animate-fade-up">
        <TelegramLogin
          loginPending={loginPending}
          loginExpired={loginExpired}
          deeplink={deeplink}
          onStartLogin={onStartLogin}
          onCancel={onCancel}
          onLabConfirm={authLab ? onLabConfirm : undefined}
        />
      </div>
      <a
        href="/"
        className="text-sm text-muted-c hover:text-[var(--ink)]"
      >
        {t("auth.back_product")}
      </a>
    </div>
  );
}

export default LoginPage;
