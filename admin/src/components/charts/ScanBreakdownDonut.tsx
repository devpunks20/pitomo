import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { chartAnimationProps } from "../../design/chartTheme";
import { formatNumber } from "../../lib/dates";
import {
  type ScanBreakdown,
  scanBreakdownItems,
  scanBreakdownLegendItems,
  scanStatusColor,
} from "../../lib/scanStatus";
import { ChartTooltip } from "./ChartTooltip";
import { ExternalLegend } from "./ExternalLegend";

interface ScanBreakdownDonutProps {
  breakdown: ScanBreakdown;
  t: (key: string) => string;
  isMobile: boolean;
  compact?: boolean;
}

export function ScanBreakdownDonut({ breakdown, t, isMobile, compact }: ScanBreakdownDonutProps) {
  const anim = chartAnimationProps();
  const donutData = scanBreakdownItems(breakdown, t);
  const legendItems = scanBreakdownLegendItems(breakdown, t, formatNumber);
  const innerRadius = isMobile ? (compact ? 40 : 42) : compact ? 48 : 52;
  const outerRadius = isMobile ? (compact ? 66 : 68) : compact ? 78 : 82;

  return (
    <div
      className={`absolute inset-0 flex items-center gap-3 ${
        compact ? "flex-col" : "flex-col md:flex-row md:gap-4"
      }`}
    >
      <div className={`min-h-0 min-w-0 ${compact ? "w-full flex-1" : "w-full h-44 md:flex-1 md:h-full"}`}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={donutData}
              dataKey="value"
              nameKey="name"
              innerRadius={innerRadius}
              outerRadius={outerRadius}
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
        stacked
        className={
          compact
            ? "w-full shrink-0 justify-center px-1 pb-1"
            : "w-full shrink-0 justify-center px-2 pb-1 md:w-auto md:min-w-[10rem] md:max-w-[14rem] md:justify-center md:py-2 md:pb-2"
        }
        items={legendItems}
      />
    </div>
  );
}
