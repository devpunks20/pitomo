import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import * as api from "../api";
import { KpiCard } from "../components/analytics/KpiCard";
import { PeriodSelector } from "../components/analytics/PeriodSelector";
import { SectionNav } from "../components/analytics/SectionNav";
import { ChartFrame, ChartTooltip, ExternalLegend } from "../components/charts";
import {
  chartAnimationProps,
  chartAxisTick,
  chartColors,
  shortDateLabel,
} from "../design/chartTheme";
import { usePeriod } from "../lib/hooks/usePeriod";
import { ensureTimeseriesPoints } from "../lib/ensureArray";
import { formatNumber, inclusiveDaySpan } from "../lib/dates";
import { scanBreakdownItems, scanStatusColor } from "../lib/scanStatus";
import { useI18n } from "../i18n";
import { useIsMobile } from "../lib/hooks/useIsMobile";

const NAV_ITEMS = [
  { id: "users", label: "users" },
  { id: "pets", label: "pets" },
  { id: "scans", label: "scans" },
  { id: "medical", label: "medical" },
] as const;

export default function AnalyticsPage() {
  const { t } = useI18n();
  const { from, to, granularity, presetDays, setPreset, setCustom, setGranularity } = usePeriod(30);
  const span = inclusiveDaySpan(from, to);
  const chartsOk = span > 0 && span <= 90;

  return (
    <div className="space-y-6">
      <header className="animate-fade-up">
        <h1 className="text-2xl font-semibold font-display">{t("analytics.title")}</h1>
        <p className="text-[var(--color-muted)] text-sm mt-1">{t("analytics.subtitle")}</p>
      </header>

      <div className="sticky top-0 z-10 bg-[var(--color-bg)]/90 backdrop-blur-md pb-3 space-y-3 -mx-1 px-1">
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 space-y-3">
          <PeriodSelector
            preset={presetDays}
            from={from}
            to={to}
            granularity={granularity}
            onPresetChange={setPreset}
            onCustomChange={setCustom}
            onGranularityChange={setGranularity}
            showGranularity
          />
          <p className="text-xs text-[var(--color-muted)]">
            {from} — {to} · {span} {t("period.days")}
          </p>
        </div>
        <SectionNav
          items={NAV_ITEMS.map((item) => {
            if (item.id === "users") return { ...item, label: t("section.users") };
            if (item.id === "pets") return { ...item, label: t("section.pets") };
            if (item.id === "scans") return { ...item, label: t("section.scans") };
            if (item.id === "medical") return { ...item, label: t("section.medical") };
            return item;
          })}
        />
      </div>

      <UsersSection from={from} to={to} granularity={granularity} chartsOk={chartsOk} />
      <PetsSection from={from} to={to} granularity={granularity} chartsOk={chartsOk} />
      <ScansSection from={from} to={to} granularity={granularity} chartsOk={chartsOk} />
      <MedicalSection from={from} to={to} />
    </div>
  );
}

interface SectionProps {
  from: string;
  to: string;
  granularity: string;
  chartsOk: boolean;
}

function UsersSection({ from, to, granularity, chartsOk }: SectionProps) {
  const { t } = useI18n();
  const isMobile = useIsMobile();
  const anim = chartAnimationProps();
  const overviewQ = useQuery({
    queryKey: ["statsOverview", from, to],
    queryFn: () => api.getStatsOverview({ from, to }),
    staleTime: 60_000,
  });
  const tsQ = useQuery({
    queryKey: ["statsTimeseries-users", from, to, granularity],
    queryFn: () => api.getStatsTimeseries({ from, to, granularity, metrics: "users_new" }),
    enabled: chartsOk,
    staleTime: 60_000,
  });
  const ov = overviewQ.data;
  const points = ensureTimeseriesPoints(tsQ.data?.points).map((p) => ({
    ...p,
    lab: shortDateLabel(p.date ?? ""),
    users_new: Number(p.users_new) || 0,
  }));

  const chartState = !chartsOk
    ? "span"
    : tsQ.isError
      ? "error"
      : tsQ.isPending
        ? "loading"
        : points.length > 0
          ? "ready"
          : "empty";

  return (
    <section id="users" className="space-y-4 scroll-mt-40">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold font-display">{t("section.users")}</h2>
        <Link to="/r/users" className="text-xs text-[var(--brand-ink)] hover:underline">
          {t("chart.open_list")}
        </Link>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <KpiCard label={t("kpi.total")} value={ov ? formatNumber(ov.users_total) : "—"} tone="accent" to="/r/users" />
        <KpiCard label={t("kpi.new")} value={ov ? formatNumber(ov.users_new) : "—"} tone="success" to="/r/users" />
        <KpiCard
          label={t("kpi.admins")}
          value={ov ? formatNumber(ov.admins_total) : "—"}
          to="/r/users?is_admin__exact=true"
        />
      </div>
      <ChartFrame
        title={t("chart.new_users")}
        state={chartState}
        heightClass="h-56 sm:h-64"
        errorMessage={tsQ.error ? (tsQ.error as Error).message : undefined}
        onRetry={() => tsQ.refetch()}
      >
        <div className="absolute inset-0">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={points} margin={{ top: 8, right: 4, left: -12, bottom: 0 }}>
              <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="lab" stroke="var(--color-muted)" tick={chartAxisTick} minTickGap={isMobile ? 28 : 16} />
              <YAxis stroke="var(--color-muted)" tick={chartAxisTick} width={36} allowDecimals={false} />
              <Tooltip content={<ChartTooltip valueFormatter={(v) => formatNumber(Number(v))} />} />
              <Area
                type="monotone"
                dataKey="users_new"
                name={t("chart.new_users")}
                stroke={chartColors.brandHex}
                fill={chartColors.brandHex}
                fillOpacity={0.15}
                strokeWidth={2.25}
                {...anim}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </ChartFrame>
    </section>
  );
}

function PetsSection({ from, to, granularity, chartsOk }: SectionProps) {
  const { t } = useI18n();
  const isMobile = useIsMobile();
  const anim = chartAnimationProps();
  const overviewQ = useQuery({
    queryKey: ["statsOverview", from, to],
    queryFn: () => api.getStatsOverview({ from, to }),
    staleTime: 60_000,
  });
  const tsQ = useQuery({
    queryKey: ["statsTimeseries-pets", from, to, granularity],
    queryFn: () => api.getStatsTimeseries({ from, to, granularity, metrics: "pets_new" }),
    enabled: chartsOk,
    staleTime: 60_000,
  });
  const ov = overviewQ.data;
  const points = ensureTimeseriesPoints(tsQ.data?.points).map((p) => ({
    ...p,
    lab: shortDateLabel(p.date ?? ""),
    pets_new: Number(p.pets_new) || 0,
  }));

  const chartState = !chartsOk
    ? "span"
    : tsQ.isError
      ? "error"
      : tsQ.isPending
        ? "loading"
        : points.length > 0
          ? "ready"
          : "empty";

  return (
    <section id="pets" className="space-y-4 scroll-mt-40">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold font-display">{t("section.pets")}</h2>
        <Link to="/r/pets" className="text-xs text-[var(--brand-ink)] hover:underline">
          {t("chart.open_list")}
        </Link>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
        <KpiCard label={t("kpi.total")} value={ov ? formatNumber(ov.pets_total) : "—"} tone="accent" to="/r/pets" />
        <KpiCard label={t("kpi.new")} value={ov ? formatNumber(ov.pets_new) : "—"} tone="success" to="/r/pets" />
      </div>
      <ChartFrame
        title={t("chart.pets")}
        state={chartState}
        heightClass="h-56 sm:h-64"
        errorMessage={tsQ.error ? (tsQ.error as Error).message : undefined}
        onRetry={() => tsQ.refetch()}
      >
        <div className="absolute inset-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={points} margin={{ top: 8, right: 4, left: -12, bottom: 0 }}>
              <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="lab" stroke="var(--color-muted)" tick={chartAxisTick} minTickGap={isMobile ? 28 : 16} />
              <YAxis stroke="var(--color-muted)" tick={chartAxisTick} width={36} allowDecimals={false} />
              <Tooltip content={<ChartTooltip valueFormatter={(v) => formatNumber(Number(v))} />} />
              <Bar dataKey="pets_new" name={t("chart.pets")} fill={chartColors.brand2Hex} radius={[4, 4, 0, 0]} {...anim} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </ChartFrame>
    </section>
  );
}

function ScansSection({ from, to, granularity, chartsOk }: SectionProps) {
  const { t } = useI18n();
  const isMobile = useIsMobile();
  const anim = chartAnimationProps();
  const overviewQ = useQuery({
    queryKey: ["statsOverview", from, to],
    queryFn: () => api.getStatsOverview({ from, to }),
    staleTime: 60_000,
  });
  const tsQ = useQuery({
    queryKey: ["statsTimeseries-scans", from, to, granularity],
    queryFn: () =>
      api.getStatsTimeseries({
        from,
        to,
        granularity,
        metrics: "scans_created,scans_completed,scans_failed",
      }),
    enabled: chartsOk,
    staleTime: 60_000,
  });
  const breakdownQ = useQuery({
    queryKey: ["scansBreakdown", from, to],
    queryFn: () => api.getScansBreakdown({ from, to }),
    staleTime: 60_000,
  });

  const ov = overviewQ.data;
  const points = ensureTimeseriesPoints(tsQ.data?.points).map((p) => ({
    ...p,
    lab: shortDateLabel(p.date ?? ""),
  }));
  const bd = breakdownQ.data;
  const donutData = bd ? scanBreakdownItems(bd, t) : [];

  const barState = !chartsOk
    ? "span"
    : tsQ.isError
      ? "error"
      : tsQ.isPending
        ? "loading"
        : points.length > 0
          ? "ready"
          : "empty";

  const donutState = breakdownQ.isError
    ? "error"
    : breakdownQ.isPending
      ? "loading"
      : donutData.length > 0
        ? "ready"
        : "empty";

  return (
    <section id="scans" className="space-y-4 scroll-mt-40">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold font-display">{t("section.scans")}</h2>
        <Link to="/r/passport_scans" className="text-xs text-[var(--brand-ink)] hover:underline">
          {t("chart.open_list")}
        </Link>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <KpiCard label={t("kpi.total")} value={ov ? formatNumber(ov.scans_total) : "—"} tone="accent" to="/r/passport_scans" />
        <KpiCard
          label={t("kpi.completed")}
          value={ov ? formatNumber(ov.scans_completed) : "—"}
          tone="success"
          to="/r/passport_scans?status__exact=completed"
        />
        <KpiCard
          label={t("kpi.scans_failed")}
          value={ov ? formatNumber(ov.scans_failed) : "—"}
          tone="danger"
          to="/r/passport_scans?status__exact=failed"
        />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartFrame
          title={t("chart.scans_flow")}
          state={barState}
          heightClass="h-56 sm:h-64"
          errorMessage={tsQ.error ? (tsQ.error as Error).message : undefined}
          onRetry={() => tsQ.refetch()}
        >
          <div className="absolute inset-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={points} margin={{ top: 8, right: 4, left: -12, bottom: 0 }}>
                <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="lab" stroke="var(--color-muted)" tick={chartAxisTick} minTickGap={isMobile ? 28 : 16} />
                <YAxis stroke="var(--color-muted)" tick={chartAxisTick} width={36} allowDecimals={false} />
                <Tooltip content={<ChartTooltip valueFormatter={(v) => formatNumber(Number(v))} />} />
                <Bar dataKey="scans_completed" name={t("chart.done")} stackId="a" fill={chartColors.okHex} {...anim} />
                <Bar dataKey="scans_created" name={t("chart.created")} stackId="a" fill={chartColors.brand2Hex} {...anim} />
                <Bar dataKey="scans_failed" name={t("chart.failed")} stackId="a" fill={chartColors.dangerHex} radius={[3, 3, 0, 0]} {...anim} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartFrame>
        <ChartFrame
          title={t("chart.scans_breakdown")}
          state={donutState}
          heightClass="h-56 sm:h-64"
          errorMessage={breakdownQ.error ? (breakdownQ.error as Error).message : undefined}
          onRetry={() => breakdownQ.refetch()}
        >
          <div className="absolute inset-0 flex flex-col">
            <div className="flex-1 min-h-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={donutData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={isMobile ? 40 : 48}
                    outerRadius={isMobile ? 66 : 78}
                    paddingAngle={3}
                    cornerRadius={4}
                    {...anim}
                  >
                    {donutData.map((d) => (
                      <Cell key={d.status} fill={scanStatusColor(d.status)} stroke="transparent" />
                    ))}
                  </Pie>
                  <Tooltip content={<ChartTooltip valueFormatter={(v) => formatNumber(Number(v))} />} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ExternalLegend
              className="justify-center px-1 pb-1"
              items={donutData.map((d) => ({
                name: d.name,
                color: scanStatusColor(d.status),
                value: formatNumber(d.value),
              }))}
            />
          </div>
        </ChartFrame>
      </div>
    </section>
  );
}

function MedicalSection({ from, to }: { from: string; to: string }) {
  const { t } = useI18n();
  const overviewQ = useQuery({
    queryKey: ["statsOverview", from, to],
    queryFn: () => api.getStatsOverview({ from, to }),
    staleTime: 60_000,
  });
  const ov = overviewQ.data;

  return (
    <section id="medical" className="space-y-4 scroll-mt-40">
      <h2 className="text-lg font-semibold font-display">{t("section.medical")}</h2>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <KpiCard
          label={t("kpi.vaccinations")}
          value={ov ? formatNumber(ov.vaccinations_total) : "—"}
          to="/r/vaccinations"
        />
        <KpiCard label={t("kpi.treatments")} value={ov ? formatNumber(ov.treatments_total) : "—"} to="/r/treatments" />
        <KpiCard label={t("kpi.operations")} value={ov ? formatNumber(ov.operations_total) : "—"} to="/r/operations" />
      </div>
    </section>
  );
}
