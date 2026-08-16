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

type ToastKind = "success" | "error";

type ToastItem = {
  id: number;
  kind: ToastKind;
  message: string;
};

type ToastContextValue = {
  showToast: (message: string) => void;
  showSuccess: (key: TranslationKey, vars?: Record<string, string | number>) => void;
  showError: (code: ErrorCode | string) => void;
  showErrorFrom: (error: unknown) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

const AUTO_DISMISS_MS = 5000;

export function ToastProvider({ children }: { children: ReactNode }) {
  const { tr } = useLocale();
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const idRef = useRef(0);
  const timersRef = useRef<Map<number, number>>(new Map());

  const dismiss = useCallback((id: number) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (kind: ToastKind, message: string) => {
      const id = ++idRef.current;
      setToasts((prev) => [...prev, { id, kind, message }]);
      const timer = window.setTimeout(() => dismiss(id), AUTO_DISMISS_MS);
      timersRef.current.set(id, timer);
    },
    [dismiss],
  );

  const showToast = useCallback((message: string) => pushToast("success", message), [pushToast]);

  const showSuccess = useCallback(
    (key: TranslationKey, vars?: Record<string, string | number>) => {
      pushToast("success", tr(key, vars));
    },
    [pushToast, tr],
  );

  const showError = useCallback(
    (code: ErrorCode | string) => {
      pushToast("error", tr(errorCodeToTranslationKey(String(code))));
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
    <ToastContext.Provider value={{ showToast, showSuccess, showError, showErrorFrom }}>
      {children}
      <div className="toast-container" aria-live="polite">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`toast toast--${toast.kind}`}
            role={toast.kind === "error" ? "alert" : "status"}
            onClick={() => dismiss(toast.id)}
          >
            <span className="toast__message">{toast.message}</span>
            <button
              type="button"
              className="toast__close"
              aria-label={tr("toast_close")}
              onClick={(e) => {
                e.stopPropagation();
                dismiss(toast.id);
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
