import { Suspense, useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import { useReducedMotion } from "framer-motion";
import type { LottieRefCurrentProps } from "lottie-react";

export type PassportScanAnimationState = "idle" | "scanning" | "complete" | "error";

type PassportScanAnimationProps = {
  state: PassportScanAnimationState;
  current?: number;
  total?: number;
  previews?: string[];
  ariaLabel: string;
};

type LottieAsset = "dog-walking" | "scan-success" | "scan-loading";

type LottiePlayerProps = {
  animationData: object;
  loop?: boolean;
  autoplay?: boolean;
  className?: string;
  lottieRef?: React.RefObject<LottieRefCurrentProps | null>;
};

const LOTTIE_URLS: Record<LottieAsset, string> = {
  "dog-walking": "/lottie/dog-walking.json",
  "scan-success": "/lottie/scan-success.json",
  "scan-loading": "/lottie/scan-loading.json",
};

const lottieCache = new Map<LottieAsset, object>();
let lottieModulePromise: Promise<ComponentType<LottiePlayerProps>> | null = null;

function loadLottieComponent() {
  if (!lottieModulePromise) {
    lottieModulePromise = import("lottie-react").then((mod) => mod.default as ComponentType<LottiePlayerProps>);
  }
  return lottieModulePromise;
}

async function loadLottieAsset(asset: LottieAsset): Promise<object> {
  const cached = lottieCache.get(asset);
  if (cached) return cached;
  const res = await fetch(LOTTIE_URLS[asset]);
  if (!res.ok) throw new Error(`Lottie ${asset} failed`);
  const data = (await res.json()) as object;
  lottieCache.set(asset, data);
  return data;
}

function progressRatio(current: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(1, Math.max(0, current / total));
}

function DocumentIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="currentColor">
      <path d="M8 2h8l4 4v16a2 2 0 01-2 2H8a2 2 0 01-2-2V4a2 2 0 012-2zm6 1.5V8h4.5L14 3.5zM8 4v16h12V9h-5V4H8z" />
      <path d="M10 13h8v1.5H10V13zm0 3.5h6V18h-6v-1.5z" opacity="0.65" />
    </svg>
  );
}

function PawIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden="true">
      <ellipse cx="8" cy="11" rx="3.5" ry="2.8" fill="currentColor" opacity="0.9" />
      <circle cx="4.5" cy="6.5" r="1.6" fill="currentColor" />
      <circle cx="8" cy="5" r="1.6" fill="currentColor" />
      <circle cx="11.5" cy="6.5" r="1.6" fill="currentColor" />
    </svg>
  );
}

function LottiePlayer(props: LottiePlayerProps) {
  const [Player, setPlayer] = useState<ComponentType<LottiePlayerProps> | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadLottieComponent().then((Comp) => {
      if (!cancelled) setPlayer(() => Comp);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!Player) return <div className={props.className} aria-hidden="true" />;
  return <Player {...props} aria-hidden="true" />;
}

function useLottieAsset(asset: LottieAsset | null) {
  const [data, setData] = useState<object | null>(asset ? (lottieCache.get(asset) ?? null) : null);

  useEffect(() => {
    if (!asset) return;
    let cancelled = false;
    loadLottieAsset(asset)
      .then((json) => {
        if (!cancelled) setData(json);
      })
      .catch(() => {
        if (!cancelled && asset === "dog-walking") {
          loadLottieAsset("scan-loading").then((json) => {
            if (!cancelled) setData(json);
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [asset]);

  return data;
}

export function PassportScanAnimation({
  state,
  current = 0,
  total = 1,
  previews = [],
  ariaLabel,
}: PassportScanAnimationProps) {
  const reducedMotion = useReducedMotion();
  const successRef = useRef<LottieRefCurrentProps>(null);
  const ratio =
    state === "complete" ? 1 : state === "scanning" ? progressRatio(current, total) : 0;
  const ringRadius = 34;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - ratio);
  const pawSlots = Math.min(Math.max(total, 1), 8);
  const showPreviews = previews.length > 0 && state === "complete";

  const lottieAsset: LottieAsset | null =
    state === "scanning" ? "dog-walking" : state === "complete" ? "scan-success" : null;
  const lottieData = useLottieAsset(lottieAsset);

  useEffect(() => {
    if (state === "complete" && successRef.current) {
      successRef.current.goToAndPlay(0, true);
    }
  }, [state, lottieData]);

  const percentLabel = useMemo(() => {
    if (state !== "scanning" || total <= 1) return null;
    return `${current}/${total}`;
  }, [state, current, total]);

  return (
    <div
      className={`passport-scan-anim passport-scan-anim--${state}`}
      role="img"
      aria-label={ariaLabel}
    >
      <svg className="passport-scan-anim__ring" viewBox="0 0 80 80" aria-hidden="true">
        <circle
          className="passport-scan-anim__ring-track"
          cx="40"
          cy="40"
          r={ringRadius}
          fill="none"
          strokeWidth="4"
        />
        <circle
          className="passport-scan-anim__ring-progress"
          cx="40"
          cy="40"
          r={ringRadius}
          fill="none"
          strokeWidth="4"
          strokeDasharray={ringCircumference}
          strokeDashoffset={state === "idle" ? ringCircumference : ringOffset}
          strokeLinecap="round"
          transform="rotate(-90 40 40)"
        />
        {state === "scanning" && !reducedMotion ? (
          <circle
            className="passport-scan-anim__ring-pulse"
            cx="40"
            cy="40"
            r={ringRadius}
            fill="none"
            strokeWidth="4"
          />
        ) : null}
      </svg>

      <div className="passport-scan-anim__center">
        {showPreviews ? (
          <div className="passport-scan-anim__previews" aria-hidden="true">
            {previews.map((src) => (
              <img key={src} src={src} alt="" />
            ))}
          </div>
        ) : null}

        {state === "idle" ? (
          <DocumentIcon className="passport-scan-anim__doc-icon" />
        ) : null}

        {state === "scanning" && lottieData ? (
          <Suspense fallback={null}>
            <LottiePlayer
              animationData={lottieData}
              loop={!reducedMotion}
              autoplay={!reducedMotion}
              className="passport-scan-anim__lottie passport-scan-anim__lottie--scan"
            />
          </Suspense>
        ) : null}

        {state === "complete" && lottieData ? (
          <Suspense fallback={null}>
            <LottiePlayer
              lottieRef={successRef}
              animationData={lottieData}
              loop={false}
              autoplay={!reducedMotion}
              className="passport-scan-anim__lottie passport-scan-anim__lottie--success"
            />
          </Suspense>
        ) : null}

        {state === "error" ? (
          <span className="passport-scan-anim__error-icon" aria-hidden="true">
            !
          </span>
        ) : null}

        {percentLabel ? (
          <span className="passport-scan-anim__fraction" aria-hidden="true">
            {percentLabel}
          </span>
        ) : null}
      </div>

      {state === "scanning" && total > 1 ? (
        <div className="passport-scan-anim__paws" aria-hidden="true">
          {Array.from({ length: pawSlots }, (_, i) => (
            <PawIcon
              key={i}
              className={`passport-scan-anim__paw${i < current ? " passport-scan-anim__paw--filled" : ""}${
                i === current - 1 && !reducedMotion ? " passport-scan-anim__paw--active" : ""
              }`}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}
