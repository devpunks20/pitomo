import { useTheme } from "../theme";

export function BrandMark({
  size = 40,
  className = "",
  variant,
}: {
  size?: number;
  className?: string;
  variant?: "light" | "dark";
}) {
  const { resolved } = useTheme();
  const mode = variant ?? resolved;
  const base = import.meta.env.BASE_URL.replace(/\/$/, "") || "/admin";
  const src = mode === "dark" ? `${base}/brand/logo-dark.png` : `${base}/brand/logo.png`;

  return (
    <img
      src={src}
      width={size}
      height={size}
      alt="Pitomo Admin"
      className={`brand-mark ${className}`.trim()}
      style={{ borderRadius: Math.round(size * 0.22), display: "block" }}
      decoding="async"
    />
  );
}

export function BrandWordmark({
  size = 40,
  className = "",
  showMark = true,
  subtitle,
}: {
  size?: number;
  className?: string;
  showMark?: boolean;
  subtitle?: string;
}) {
  return (
    <span className={`brand-wordmark inline-flex items-center gap-2 sm:gap-3 ${className}`}>
      {showMark && <BrandMark size={size} />}
      <span className="flex flex-col leading-tight min-w-0">
        <span className="brand-wordmark-text font-display font-bold tracking-tight whitespace-nowrap">
          Pitomo
        </span>
        {subtitle ? (
          <span className="text-xs text-muted-c font-medium tracking-wide uppercase">{subtitle}</span>
        ) : null}
      </span>
    </span>
  );
}
