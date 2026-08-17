import { useI18n } from "../../i18n";
import { BrandMark } from "../BrandWordmark";

export type LoaderSize = "xs" | "sm" | "md" | "lg";

type LoaderProps = {
  size?: LoaderSize | number;
  label?: string;
  showLabel?: boolean;
  layout?: "inline" | "block" | "page";
  className?: string;
};

const SIZE_PX: Record<LoaderSize, number> = {
  xs: 18,
  sm: 28,
  md: 44,
  lg: 64,
};

function resolvePx(size: LoaderSize | number): number {
  return typeof size === "number" ? size : SIZE_PX[size];
}

export function BrandLoaderMark({
  size = 44,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  return <BrandMark size={size} className={`brand-loader-mark ${className}`.trim()} />;
}

export function Loader({
  size = "md",
  label,
  showLabel = true,
  layout = "block",
  className = "",
}: LoaderProps) {
  const { t } = useI18n();
  const text = label ?? t("common.loading");
  const px = resolvePx(size);

  return (
    <div
      className={`brand-loader brand-loader--${layout} ${className}`.trim()}
      role="status"
      aria-label={text}
      aria-busy="true"
    >
      <span className="brand-loader-spin-wrap">
        <BrandLoaderMark size={px} />
      </span>
      {showLabel && <span className="brand-loader-label">{text}</span>}
    </div>
  );
}

export function LoaderInline({
  label,
  showLabel = false,
}: {
  label?: string;
  showLabel?: boolean;
}) {
  return <Loader size="xs" layout="inline" label={label} showLabel={showLabel} />;
}
