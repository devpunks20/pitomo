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
  persistent?: boolean;
  onClick?: () => void;
  onDismiss?: () => void;
};

export type NoticeToastOpts = {
  key?: string;
  title?: string;
  message: string;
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

const AUTO_DISMISS_MS = 5000;

export function ToastProvider({ children }: { children: ReactNode }) {
  const { tr } = useLocale();
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const idRef = useRef(0);
  const timersRef = useRef<Map<number, number>>(new Map());

  const dismiss = useCallback((id: number, invokeOnDismiss = false) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => {
      const item = prev.find((t) => t.id === id);
      if (invokeOnDismiss) item?.onDismiss?.();
      return prev.filter((t) => t.id !== id);
    });
  }, []);

  const dismissToastByKey = useCallback((key: string) => {
    setToasts((prev) => {
      const match = prev.find((t) => t.key === key);
      if (match) {
        const timer = timersRef.current.get(match.id);
        if (timer) {
          window.clearTimeout(timer);
          timersRef.current.delete(match.id);
        }
      }
      return prev.filter((t) => t.key !== key);
    });
  }, []);

  const pushToast = useCallback(
    (item: Omit<ToastItem, "id">) => {
      const id = ++idRef.current;
      let added = true;
      setToasts((prev) => {
        if (item.key && prev.some((t) => t.key === item.key)) {
          added = false;
          return prev;
        }
        return [...prev, { ...item, id }];
      });
      if (!added || item.persistent) return;
      const timer = window.setTimeout(() => dismiss(id), AUTO_DISMISS_MS);
      timersRef.current.set(id, timer);
    },
    [dismiss],
  );

  const showToast = useCallback((message: string) => pushToast({ kind: "success", message }), [pushToast]);

  const showNotice = useCallback((opts: NoticeToastOpts) => {
    pushToast({
      kind: "notice",
      key: opts.key,
      title: opts.title,
      message: opts.message,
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
    },
    [],
  );

  return (
    <ToastContext.Provider
      value={{ showToast, showSuccess, showError, showErrorFrom, showNotice, dismissToastByKey }}
    >
      {children}
      <div className="toast-container" aria-live="polite">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`toast toast--${toast.kind}`}
            role={toast.kind === "error" ? "alert" : "status"}
            onClick={() => {
              toast.onClick?.();
              dismiss(toast.id, true);
            }}
          >
            <div className="toast__text">
              {toast.title ? <strong className="toast__title">{toast.title}</strong> : null}
              {toast.message ? <span className="toast__message">{toast.message}</span> : null}
            </div>
            <button
              type="button"
              className="toast__close"
              aria-label={tr("toast_close")}
              onClick={(e) => {
                e.stopPropagation();
                dismiss(toast.id, true);
              }}
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}
