import { Area, AreaChart, ResponsiveContainer, YAxis } from "recharts";
import { chartColors } from "../../design/chartTheme";

interface SparklineProps {
  data: number[];
  width?: number;
  height?: number;
  color?: string;
  positive?: boolean;
}

export function Sparkline({
  data,
  width = 88,
  height = 32,
  color,
  positive,
}: SparklineProps) {
  const resolvedColor =
    color ??
    (positive === true
      ? chartColors.okHex
      : positive === false
        ? chartColors.dangerHex
        : chartColors.brandHex);
  const chartData = data.map((v, i) => ({ v, i }));
  const gradId = `spark-${data.length}-${data[0]}-${data[data.length - 1]}`;

  return (
    <div style={{ width, height }} className="shrink-0 opacity-90">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={chartData} margin={{ top: 2, right: 0, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={resolvedColor} stopOpacity={0.35} />
              <stop offset="100%" stopColor={resolvedColor} stopOpacity={0} />
            </linearGradient>
          </defs>
          <YAxis domain={["dataMin", "dataMax"]} hide />
          <Area
            type="monotone"
            dataKey="v"
            stroke={resolvedColor}
            strokeWidth={1.75}
            fill={`url(#${gradId})`}
            isAnimationActive={false}
            dot={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
