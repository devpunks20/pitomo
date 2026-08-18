import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { TranslationKey } from "../i18n/translations";
import { errorCodeToTranslationKey, resolveErrorCode, type ErrorCode } from "../utils/errors";
import { useLocale } from "./LocaleContext";

type ToastKind = "success" | "error" | "notice";

type ToastItem = {
  id: number;
  key?: string;
  kind: ToastKind;
  title?: string;
  message: string;
  petLabel?: string;
  when?: string;
  tz?: string;
  persistent?: boolean;
  leaving?: boolean;
  onClick?: () => void;
  onDismiss?: () => void;
};

export type NoticeToastOpts = {
  key?: string;
  title?: string;
  message?: string;
  petLabel?: string;
  when?: string;
  tz?: string;
  persistent?: boolean;
  onClick?: () => void;
  onDismiss?: () => void;
};

type ToastContextValue = {
  showToast: (message: string) => void;
  showSuccess: (key: TranslationKey, vars?: Record<string, string | number>) => void;
  showError: (code: ErrorCode | string) => void;
  showErrorFrom: (error: unknown) => void;
  showNotice: (opts: NoticeToastOpts) => void;
  dismissToastByKey: (key: string) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

const VISIBLE_MS = 5000;
const FADE_MS = 1000;

export function ToastProvider({ children }: { children: ReactNode }) {
  const { tr } = useLocale();
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const idRef = useRef(0);
  const timersRef = useRef<Map<number, number>>(new Map());
  const leavingRef = useRef<Set<number>>(new Set());

  const finishDismiss = useCallback((id: number) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
    leavingRef.current.delete(id);
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const startLeave = useCallback(
    (id: number, invokeOnDismiss = false) => {
      if (leavingRef.current.has(id)) return;
      leavingRef.current.add(id);
      const timer = timersRef.current.get(id);
      if (timer) {
        window.clearTimeout(timer);
        timersRef.current.delete(id);
      }
      setToasts((prev) => {
        const item = prev.find((t) => t.id === id);
        if (!item) {
          leavingRef.current.delete(id);
          return prev;
        }
        if (invokeOnDismiss) item.onDismiss?.();
        return prev.map((t) => (t.id === id ? { ...t, leaving: true } : t));
      });
      const fadeTimer = window.setTimeout(() => finishDismiss(id), FADE_MS);
      timersRef.current.set(id, fadeTimer);
    },
    [finishDismiss],
  );

  const dismissToastByKey = useCallback(
    (key: string) => {
      setToasts((prev) => {
        const match = prev.find((t) => t.key === key);
        if (match) startLeave(match.id, true);
        return prev;
      });
    },
    [startLeave],
  );

  const pushToast = useCallback(
    (item: Omit<ToastItem, "id">) => {
      const id = ++idRef.current;
      setToasts((prev) => {
        if (item.key && prev.some((t) => t.key === item.key)) {
          return prev;
        }
        if (!item.persistent) {
          const timer = window.setTimeout(() => startLeave(id), VISIBLE_MS);
          timersRef.current.set(id, timer);
        }
        return [...prev, { ...item, id }];
      });
    },
    [startLeave],
  );

  const showToast = useCallback((message: string) => pushToast({ kind: "success", message }), [pushToast]);

  const showNotice = useCallback((opts: NoticeToastOpts) => {
    pushToast({
      kind: "notice",
      key: opts.key,
      title: opts.title,
      message: opts.message ?? "",
      petLabel: opts.petLabel,
      when: opts.when,
      tz: opts.tz,
      persistent: opts.persistent,
      onClick: opts.onClick,
      onDismiss: opts.onDismiss,
    });
  }, [pushToast]);

  const showSuccess = useCallback(
    (key: TranslationKey, vars?: Record<string, string | number>) => {
      pushToast({ kind: "success", message: tr(key, vars) });
    },
    [pushToast, tr],
  );

  const showError = useCallback(
    (code: ErrorCode | string) => {
      pushToast({ kind: "error", message: tr(errorCodeToTranslationKey(String(code))) });
    },
    [pushToast, tr],
  );

  const showErrorFrom = useCallback(
    (error: unknown) => {
      showError(resolveErrorCode(error));
    },
    [showError],
  );

  useEffect(
    () => () => {
      for (const timer of timersRef.current.values()) {
        window.clearTimeout(timer);
      }
      timersRef.current.clear();
      leavingRef.current.clear();
    },
    [],
  );

  return (
    <ToastContext.Provider
      value={{ showToast, showSuccess, showError, showErrorFrom, showNotice, dismissToastByKey }}
    >
      {children}
      <div className="toast-container" aria-live="polite">
        {toasts.map((toast) => {
          const isNoticeCard =
            toast.kind === "notice" && Boolean(toast.title || toast.petLabel || toast.when);
          return (
            <div
              key={toast.id}
              className={`toast toast--${toast.kind}${isNoticeCard ? " toast--notice-card" : ""}${toast.leaving ? " toast--out" : ""}`}
              role={toast.kind === "error" ? "alert" : "status"}
              tabIndex={toast.onClick ? 0 : undefined}
              onClick={() => {
                toast.onClick?.();
                startLeave(toast.id, true);
              }}
              onKeyDown={(e) => {
                if (!toast.onClick) return;
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  toast.onClick();
                  startLeave(toast.id, true);
                }
              }}
            >
              {isNoticeCard ? (
                <span className="toast__bell" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none">
                    <path
                      d="M6.4 10.2a5.6 5.6 0 0 1 11.2 0c0 4.1 1.4 5.4 1.4 5.4H5s1.4-1.3 1.4-5.4Z"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M10 18.4a2 2 0 0 0 4 0"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
              ) : null}
              <div className="toast__text">
                {toast.title ? <strong className="toast__title">{toast.title}</strong> : null}
                {toast.petLabel ? <span className="toast__pets">{toast.petLabel}</span> : null}
                {toast.when ? (
                  <span className="toast__when reminder-when">
                    {toast.when}
                    {toast.tz ? <span className="reminder-tz">{toast.tz}</span> : null}
                  </span>
                ) : null}
                {toast.message ? <span className="toast__message">{toast.message}</span> : null}
              </div>
              <button
                type="button"
                className="toast__close"
                aria-label={tr("toast_close")}
                onClick={(e) => {
                  e.stopPropagation();
                  startLeave(toast.id, true);
                }}
              >
                ×
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}
