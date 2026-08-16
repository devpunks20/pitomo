import { useCallback, useEffect, useRef, useState } from "react";
import { labConfirmLogin, pollTgStatus, startTgLogin, useAuthLabConfirm } from "../api/authApi";
import { setStoredUser, setTokens } from "../auth";
import type { User } from "../types";
import { resolveErrorCode, type ErrorCode } from "../utils/errors";

type LoginState = "idle" | "loading" | "waiting" | "expired" | "error";

type UseTelegramLoginOptions = {
  onSuccess?: (user: User) => void;
};

export function useTelegramLogin({ onSuccess }: UseTelegramLoginOptions = {}) {
  const authLab = useAuthLabConfirm();
  const [state, setState] = useState<LoginState>("idle");
  const [errorCode, setErrorCode] = useState<ErrorCode | null>(null);
  const [deeplink, setDeeplink] = useState<string | null>(null);

  const tokenRef = useRef<string | null>(null);
  const pollRef = useRef<number | null>(null);
  const requestRef = useRef(0);

  const stopPoll = useCallback(() => {
    if (pollRef.current) {
      window.clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  const onSuccessRef = useRef(onSuccess);
  onSuccessRef.current = onSuccess;

  const finish = useCallback(
    (access: string, refresh: string, user: User) => {
      stopPoll();
      setTokens(access, refresh);
      setStoredUser(user);
      setState("idle");
      setDeeplink(null);
      tokenRef.current = null;
      onSuccessRef.current?.(user);
    },
    [stopPoll],
  );

  const startPoll = useCallback(
    (requestId: number) => {
      stopPoll();
      pollRef.current = window.setInterval(async () => {
        if (requestId !== requestRef.current || !tokenRef.current) return;
        try {
          const st = await pollTgStatus(tokenRef.current);
          if (requestId !== requestRef.current) return;
          if (st.status === "confirmed") {
            finish(st.access_token, st.refresh_token, st.user);
          } else if (st.status === "expired") {
            stopPoll();
            setState("expired");
            setDeeplink(null);
          }
        } catch {
          /* keep polling */
        }
      }, 2000);
    },
    [finish, stopPoll],
  );

  const startLogin = useCallback(async () => {
    const requestId = ++requestRef.current;
    stopPoll();
    tokenRef.current = null;
    setErrorCode(null);
    setState("loading");
    setDeeplink(null);

    try {
      const data = await startTgLogin();
      if (requestId !== requestRef.current) return;
      tokenRef.current = data.token;
      setDeeplink(data.deeplink);
      setState("waiting");
      window.open(data.deeplink, "_blank", "noopener,noreferrer");
      startPoll(requestId);
    } catch (e) {
      if (requestId !== requestRef.current) return;
      setState("error");
      setErrorCode(resolveErrorCode(e));
    }
  }, [startPoll, stopPoll]);

  const cancelLogin = useCallback(() => {
    requestRef.current += 1;
    stopPoll();
    tokenRef.current = null;
    setState("idle");
    setDeeplink(null);
    setErrorCode(null);
  }, [stopPoll]);

  const labConfirm = useCallback(async () => {
    if (!tokenRef.current) return;
    try {
      await labConfirmLogin(tokenRef.current);
      const st = await pollTgStatus(tokenRef.current);
      if (st.status === "confirmed") {
        finish(st.access_token, st.refresh_token, st.user);
      }
    } catch {
      setState("expired");
      setDeeplink(null);
    }
  }, [finish]);

  useEffect(
    () => () => {
      requestRef.current += 1;
      stopPoll();
    },
    [stopPoll],
  );

  return {
    state,
    errorCode,
    deeplink,
    authLab,
    startLogin,
    cancelLogin,
    labConfirm,
    isBusy: state === "loading" || state === "waiting",
  };
}
