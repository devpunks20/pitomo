import type { ReactNode } from "react";
import { AlertCircle, BarChart3, RefreshCw } from "lucide-react";
import { useI18n } from "../../i18n";

type ChartState = "ready" | "loading" | "empty" | "error" | "span";

interface ChartFrameProps {
  title: string;
  subtitle?: string;
  state: ChartState;
  errorMessage?: string;
  onRetry?: () => void;
  heightClass?: string;
  actions?: ReactNode;
  children?: ReactNode;
  className?: string;
}

export function ChartFrame({
  title,
  subtitle,
  state,
  errorMessage,
  onRetry,
  heightClass = "h-64 sm:h-72",
  actions,
  children,
  className,
}: ChartFrameProps) {
  const { t } = useI18n();

  return (
    <section
      className={`chart-panel rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:p-5 ${className ?? ""}`}
    >
      <div className="flex items-start justify-between gap-3 mb-3 sm:mb-4">
        <div className="min-w-0">
          <h2 className="text-base sm:text-lg font-semibold font-display truncate">{title}</h2>
          {subtitle && <p className="text-xs text-[var(--color-muted)] mt-0.5">{subtitle}</p>}
        </div>
        {actions}
      </div>

      <div className={`relative ${heightClass}`}>
        {state === "loading" && <ChartSkeleton />}
        {state === "empty" && (
          <ChartPlaceholder
            icon={<BarChart3 className="w-8 h-8 opacity-50" />}
            title={t("chart.empty")}
            body={t("chart.empty_body")}
          />
        )}
        {state === "span" && (
          <ChartPlaceholder
            icon={<BarChart3 className="w-8 h-8 opacity-50" />}
            title={t("chart.span_title")}
            body={t("chart.span_body")}
          />
        )}
        {state === "error" && (
          <ChartPlaceholder
            icon={<AlertCircle className="w-8 h-8 text-[var(--danger)]" />}
            title={t("chart.error")}
            body={errorMessage || t("chart.error_body")}
            action={
              onRetry ? (
                <button type="button" className="btn-ghost !min-h-9 text-sm mt-2" onClick={onRetry}>
                  <RefreshCw className="w-3.5 h-3.5" />
                  {t("common.retry")}
                </button>
              ) : undefined
            }
          />
        )}
        {state === "ready" && children}
      </div>
    </section>
  );
}

function ChartSkeleton() {
  return (
    <div className="absolute inset-0 rounded-lg overflow-hidden bg-[var(--color-surface2)]/60">
      <div className="absolute inset-0 chart-skeleton-shimmer" />
      <div className="absolute inset-x-4 bottom-4 flex items-end gap-2 h-[70%]">
        {[40, 65, 35, 80, 55, 70, 45, 90, 50, 75].map((h, i) => (
          <div
            key={i}
            className="flex-1 rounded-t-md bg-[var(--brand-soft)]"
            style={{ height: `${h}%`, opacity: 0.35 + (i % 3) * 0.1 }}
          />
        ))}
      </div>
    </div>
  );
}

function ChartPlaceholder({
  icon,
  title,
  body,
  action,
}: {
  icon: ReactNode;
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4 gap-2">
      <div className="text-[var(--color-muted)]">{icon}</div>
      <p className="text-sm font-medium text-[var(--color-fg)]">{title}</p>
      <p className="text-xs text-[var(--color-muted)] max-w-xs">{body}</p>
      {action}
    </div>
  );
}
