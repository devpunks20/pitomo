import type { PeriodPreset, Granularity } from "../../lib/hooks/usePeriod";
import { useI18n } from "../../i18n";

interface PeriodSelectorProps {
  preset: PeriodPreset;
  from: string;
  to: string;
  granularity?: Granularity;
  onPresetChange: (preset: PeriodPreset) => void;
  onCustomChange: (from: string, to: string) => void;
  onGranularityChange?: (g: Granularity) => void;
  showGranularity?: boolean;
}

export function PeriodSelector({
  preset,
  from,
  to,
  granularity,
  onPresetChange,
  onCustomChange,
  onGranularityChange,
  showGranularity = false,
}: PeriodSelectorProps) {
  const { t } = useI18n();
  const presets: { key: PeriodPreset; label: string }[] = [
    { key: "7", label: "7д" },
    { key: "30", label: "30д" },
    { key: "90", label: "90д" },
    { key: "custom", label: t("period.custom") },
  ];

  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-end lg:justify-between">
      <div className="min-w-0 flex-1">
        <div className="text-xs text-[var(--color-muted)] mb-1.5">{t("period.label")}</div>
        <div
          role="group"
          aria-label={t("period.label")}
          className="period-seg inline-flex w-full sm:w-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-surface2)]/60 p-1 gap-0.5"
        >
          {presets.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              aria-pressed={preset === key}
              className={`flex-1 sm:flex-none px-3 py-2 rounded-lg text-sm font-medium min-h-[44px] sm:min-h-[40px] transition-colors ${
                preset === key
                  ? "bg-[var(--color-surface)] text-[var(--brand-ink)] shadow-sm border border-[var(--color-border)]"
                  : "text-[var(--color-muted)] hover:text-[var(--color-fg)] border border-transparent"
              }`}
              onClick={() => onPresetChange(key)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 sm:items-end">
        {preset === "custom" && (
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1 min-w-0">
              <label className="text-xs text-[var(--color-muted)]" htmlFor="period-from">
                {t("period.from")}
              </label>
              <input
                id="period-from"
                type="date"
                className="input-field mt-1 text-sm"
                value={from}
                onChange={(e) => onCustomChange(e.target.value, to)}
              />
            </div>
            <div className="flex-1 min-w-0">
              <label className="text-xs text-[var(--color-muted)]" htmlFor="period-to">
                {t("period.to")}
              </label>
              <input
                id="period-to"
                type="date"
                className="input-field mt-1 text-sm"
                value={to}
                onChange={(e) => onCustomChange(from, e.target.value)}
              />
            </div>
          </div>
        )}

        {showGranularity && onGranularityChange && (
          <div className="shrink-0">
            <label className="text-xs text-[var(--color-muted)]" htmlFor="period-granularity">
              {t("period.granularity")}
            </label>
            <div
              role="group"
              className="period-seg mt-1 inline-flex rounded-xl border border-[var(--color-border)] bg-[var(--color-surface2)]/60 p-1 gap-0.5"
            >
              {(["day", "week"] as Granularity[]).map((g) => (
                <button
                  key={g}
                  id={g === "day" ? "period-granularity" : undefined}
                  type="button"
                  aria-pressed={granularity === g}
                  className={`px-3 py-2 rounded-lg text-sm font-medium min-h-[44px] sm:min-h-[40px] transition-colors ${
                    granularity === g
                      ? "bg-[var(--color-surface)] text-[var(--brand-ink)] shadow-sm border border-[var(--color-border)]"
                      : "text-[var(--color-muted)] hover:text-[var(--color-fg)] border border-transparent"
                  }`}
                  onClick={() => onGranularityChange(g)}
                >
                  {g === "day" ? t("period.day") : t("period.week")}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
