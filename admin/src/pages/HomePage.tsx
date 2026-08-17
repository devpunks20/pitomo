import { useQuery } from "@tanstack/react-query";
import { Users, PawPrint, ScanLine, Shield, Syringe } from "lucide-react";
import {
  Area,
  AreaChart,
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
import { ChartFrame, ChartTooltip, ExternalLegend } from "../components/charts";
import {
  chartAnimationProps,
  chartAxisTick,
  chartColors,
  shortDateLabel,
  xAxisTickProps,
} from "../design/chartTheme";
import { usePeriod } from "../lib/hooks/usePeriod";
import { formatNumber, inclusiveDaySpan } from "../lib/dates";
import { scanBreakdownItems, scanStatusColor } from "../lib/scanStatus";
import { useI18n } from "../i18n";
import { useIsMobile } from "../lib/hooks/useIsMobile";

export default function HomePage() {
  const { t } = useI18n();
  const isMobile = useIsMobile();
  const { from, to, granularity, presetDays, setPreset, setCustom, setGranularity } = usePeriod(30);

  const span = inclusiveDaySpan(from, to);
  const chartsOk = span > 0 && span <= 90;
  const anim = chartAnimationProps();

  const overviewQ = useQuery({
    queryKey: ["statsOverview", from, to],
    queryFn: () => api.getStatsOverview({ from, to }),
    staleTime: 60_000,
  });

  const timeseriesQ = useQuery({
    queryKey: ["statsTimeseries", from, to, granularity],
    queryFn: () =>
      api.getStatsTimeseries({
        from,
        to,
        granularity,
        metrics: "users_new,pets_new,scans_created,scans_completed,scans_failed",
      }),
    enabled: chartsOk,
    staleTime: 60_000,
  });

  const scansQ = useQuery({
    queryKey: ["scansBreakdown", from, to],
    queryFn: () => api.getScansBreakdown({ from, to }),
    staleTime: 60_000,
  });

  if (overviewQ.isPending) {
    return <DashboardSkeleton />;
  }

  if (overviewQ.isError) {
    return (
      <div className="space-y-3">
        <p className="text-[var(--color-danger)]">{(overviewQ.error as Error).message}</p>
        <button type="button" className="btn-primary" onClick={() => overviewQ.refetch()}>
          {t("common.retry")}
        </button>
      </div>
    );
  }

  const ov = overviewQ.data!;
  const tsSeries = timeseriesQ.data?.points ?? [];
  const usersSparkline = tsSeries.map((p) => Number(p.users_new) || 0);
  const petsSparkline = tsSeries.map((p) => Number(p.pets_new) || 0);
  const scansSparkline = tsSeries.map((p) => Number(p.scans_created) || 0);

  const breakdown = scansQ.data;
  const donutData = breakdown ? scanBreakdownItems(breakdown, t) : [];

  const chartData = tsSeries.map((row) => ({
    ...row,
    lab: shortDateLabel(row.date),
  }));

  const activityState = !chartsOk
    ? "span"
    : timeseriesQ.isError
      ? "error"
      : timeseriesQ.isPending
        ? "loading"
        : chartData.length > 0
          ? "ready"
          : "empty";

  const donutState = scansQ.isError
    ? "error"
    : scansQ.isPending
      ? "loading"
      : donutData.length > 0
        ? "ready"
        : "empty";

  const activityTicks = xAxisTickProps(chartData.length, isMobile);

  return (
    <div className="space-y-6">
      <div className="animate-fade-up">
        <h1 className="text-2xl font-semibold font-display mb-1">{t("home.title")}</h1>
        <p className="text-[var(--color-muted)] text-sm">{t("home.subtitle")}</p>
      </div>

      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 space-y-3 animate-fade-up">
        <PeriodSelector
          preset={presetDays}
          from={from}
          to={to}
          granularity={granularity}
          onPresetChange={setPreset}
          onCustomChange={setCustom}
          onGranularityChange={setGranularity}
        />
        <p className="text-xs text-[var(--color-muted)]">
          {from} — {to} · {span} {t("period.days")}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3 sm:gap-4">
        <KpiCard
          icon={<Users className="w-4 h-4" />}
          label={t("kpi.users")}
          value={formatNumber(ov.users_total)}
          change={{ value: ov.users_new, label: t("kpi.new") }}
          sparklineData={usersSparkline}
          tone="accent"
          to="/r/users"
        />
        <KpiCard
          icon={<PawPrint className="w-4 h-4" />}
          label={t("kpi.pets")}
          value={formatNumber(ov.pets_total)}
          change={{ value: ov.pets_new, label: t("kpi.new") }}
          sparklineData={petsSparkline}
          to="/r/pets"
        />
        <KpiCard
          icon={<ScanLine className="w-4 h-4" />}
          label={t("kpi.scans")}
          value={formatNumber(ov.scans_total)}
          change={{ value: ov.scans_new, label: t("kpi.new") }}
          sparklineData={scansSparkline}
          to="/r/passport_scans"
        />
        <KpiCard
          icon={<Syringe className="w-4 h-4" />}
          label={t("kpi.vaccinations")}
          value={formatNumber(ov.vaccinations_total)}
          to="/r/vaccinations"
        />
        <KpiCard
          icon={<Shield className="w-4 h-4" />}
          label={t("kpi.admins")}
          value={formatNumber(ov.admins_total)}
          to="/r/users?is_admin__exact=true"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <KpiCard
          label={t("kpi.scans_done")}
          value={`${formatNumber(ov.scans_completed)}/${formatNumber(ov.scans_total)}`}
          tone="success"
          to="/r/passport_scans?status__exact=completed"
        />
        <KpiCard
          label={t("kpi.scans_queue")}
          value={`${formatNumber(ov.scans_pending)} / ${formatNumber(ov.scans_processing)}`}
          tone="accent"
          to="/r/passport_scans?status__exact=pending"
        />
        <KpiCard
          label={t("kpi.scans_failed")}
          value={formatNumber(ov.scans_failed)}
          tone="danger"
          to="/r/passport_scans?status__exact=failed"
        />
      </div>

      <ChartFrame
        title={t("chart.activity")}
        subtitle={t("chart.activity_sub")}
        state={activityState}
        errorMessage={timeseriesQ.error ? (timeseriesQ.error as Error).message : undefined}
        onRetry={() => timeseriesQ.refetch()}
        actions={
          activityState === "ready" ? (
            <ExternalLegend
              items={[
                { name: t("chart.new_users"), color: chartColors.brandHex },
                { name: t("chart.pets"), color: chartColors.brand2Hex },
                { name: t("chart.scans"), color: chartColors.okHex },
              ]}
              className="hidden sm:flex justify-end"
            />
          ) : undefined
        }
      >
        <div className="absolute inset-0">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 8, right: 4, left: -12, bottom: 0 }}>
              <defs>
                <linearGradient id="homeUsersFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={chartColors.brandHex} stopOpacity={0.35} />
                  <stop offset="100%" stopColor={chartColors.brandHex} stopOpacity={0} />
                </linearGradient>
                <linearGradient id="homePetsFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={chartColors.brand2Hex} stopOpacity={0.28} />
                  <stop offset="100%" stopColor={chartColors.brand2Hex} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="lab"
                stroke="var(--color-muted)"
                tick={chartAxisTick}
                interval={activityTicks.interval}
                minTickGap={activityTicks.minTickGap}
              />
              <YAxis stroke="var(--color-muted)" tick={chartAxisTick} width={36} allowDecimals={false} />
              <Tooltip content={<ChartTooltip valueFormatter={(v) => formatNumber(Number(v))} />} />
              <Area
                type="monotone"
                dataKey="users_new"
                name={t("chart.new_users")}
                stroke={chartColors.brandHex}
                fill="url(#homeUsersFill)"
                strokeWidth={2.25}
                {...anim}
              />
              <Area
                type="monotone"
                dataKey="pets_new"
                name={t("chart.pets")}
                stroke={chartColors.brand2Hex}
                fill="url(#homePetsFill)"
                strokeWidth={2.25}
                {...anim}
              />
              <Area
                type="monotone"
                dataKey="scans_created"
                name={t("chart.scans")}
                stroke={chartColors.okHex}
                fill="transparent"
                strokeWidth={2}
                {...anim}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </ChartFrame>

      <ChartFrame
        title={t("chart.scans_breakdown")}
        state={donutState}
        heightClass="h-56 sm:h-64"
        errorMessage={scansQ.error ? (scansQ.error as Error).message : undefined}
        onRetry={() => scansQ.refetch()}
      >
        <div className="absolute inset-0 flex flex-col md:flex-row items-center">
          <div className="w-full md:w-1/2 h-44 md:h-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={donutData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={isMobile ? 42 : 52}
                  outerRadius={isMobile ? 68 : 82}
                  paddingAngle={3}
                  cornerRadius={4}
                  {...anim}
                >
                  {donutData.map((d) => (
                    <Cell
                      key={d.status}
                      fill={scanStatusColor(d.status)}
                      stroke="transparent"
                    />
                  ))}
                </Pie>
                <Tooltip content={<ChartTooltip valueFormatter={(v) => formatNumber(Number(v))} />} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <ExternalLegend
            className="md:hidden justify-center px-2 pb-1"
            items={donutData.map((d) => ({
              name: d.name,
              color: scanStatusColor(d.status),
              value: formatNumber(d.value),
            }))}
          />
        </div>
      </ChartFrame>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-8 w-48 bg-[var(--color-surface2)] rounded-lg" />
      <div className="h-24 bg-[var(--color-surface2)] rounded-xl" />
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-24 bg-[var(--color-surface2)] rounded-xl" />
        ))}
      </div>
      <div className="h-72 bg-[var(--color-surface2)] rounded-xl" />
    </div>
  );
}
