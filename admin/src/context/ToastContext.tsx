import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { X } from "lucide-react";
import { useI18n } from "../i18n";

export type ToastTone = "error" | "info" | "ok" | "warn";

export type ToastItem = {
  id: string;
  message: string;
  tone: ToastTone;
};

type ToastContextValue = {
  showToast: (message: string, tone?: ToastTone) => void;
  showError: (err: unknown) => void;
  dismiss: (id: string) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);
const AUTO_DISMISS_MS = 7000;
let toastSeq = 0;

function ErrorToastStack({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}) {
  const { t } = useI18n();
  if (toasts.length === 0) return null;

  return (
    <div className="error-toast-region" aria-live="polite" aria-relevant="additions text">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`error-toast error-toast-${
            toast.tone === "ok"
              ? "ok"
              : toast.tone === "info"
                ? "info"
                : toast.tone === "warn"
                  ? "warn"
                  : "error"
          }`}
          role={toast.tone === "error" || toast.tone === "warn" ? "alert" : "status"}
        >
          <p className="error-toast-message">{toast.message}</p>
          <button
            type="button"
            className="error-toast-close"
            onClick={() => onDismiss(toast.id)}
            aria-label={t("toast.close")}
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
      ))}
    </div>
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timers = useRef<Map<string, number>>(new Map());

  const dismiss = useCallback((id: string) => {
    const timer = timers.current.get(id);
    if (timer != null) {
      window.clearTimeout(timer);
      timers.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const push = useCallback(
    (message: string, tone: ToastTone = "error") => {
      const trimmed = message.trim();
      if (!trimmed) return;
      const id = `toast-${++toastSeq}`;
      setToasts((prev) => {
        const next = [...prev.filter((item) => item.message !== trimmed), { id, message: trimmed, tone }];
        return next.slice(-4);
      });
      const timer = window.setTimeout(() => dismiss(id), AUTO_DISMISS_MS);
      timers.current.set(id, timer);
    },
    [dismiss],
  );

  const showToast = useCallback(
    (message: string, tone: ToastTone = "info") => {
      push(message, tone);
    },
    [push],
  );

  const showError = useCallback(
    (err: unknown) => {
      const msg =
        err instanceof Error
          ? err.message
          : typeof err === "string"
            ? err
            : "Error";
      push(msg, "error");
    },
    [push],
  );

  const value = useMemo(() => ({ showToast, showError, dismiss }), [showToast, showError, dismiss]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ErrorToastStack toasts={toasts} onDismiss={dismiss} />
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}
