import { Suspense, useEffect, useMemo, useRef, useState, type ComponentType, type CSSProperties } from "react";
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

function SadPawIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="currentColor">
      <ellipse cx="12" cy="16" rx="5" ry="4" opacity="0.9" />
      <circle cx="6.5" cy="9.5" r="2.2" />
      <circle cx="12" cy="7" r="2.2" />
      <circle cx="17.5" cy="9.5" r="2.2" />
      <circle cx="9" cy="13.5" r="1" fill="var(--bg-elevated, #1a1028)" />
      <circle cx="15" cy="13.5" r="1" fill="var(--bg-elevated, #1a1028)" />
      <path
        d="M9.5 17.5 Q12 16 14.5 17.5"
        fill="none"
        stroke="var(--bg-elevated, #1a1028)"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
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

function ScanScenePlaceholder({ reducedMotion }: { reducedMotion: boolean | null }) {
  return (
    <div className="passport-scan-anim__scan-scene" aria-hidden="true">
      <div className="passport-scan-anim__scan-doc">
        <DocumentIcon className="passport-scan-anim__doc-icon passport-scan-anim__doc-icon--scan" />
        {!reducedMotion ? <span className="passport-scan-anim__scan-beam" /> : null}
      </div>
    </div>
  );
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
  const prevCurrentRef = useRef(current);
  const [bounceIndex, setBounceIndex] = useState<number | null>(null);

  const pawSlots = Math.min(Math.max(total, 1), 8);
  const showTrail = total > 1 && state !== "idle";
  const showPreviews = previews.length > 0 && state === "complete";

  const ratio =
    state === "complete" ? 1 : state === "error" ? progressRatio(current, total) : progressRatio(current, total);

  const lottieAsset: LottieAsset | null =
    state === "scanning" ? "dog-walking" : state === "complete" ? "scan-success" : null;
  const lottieData = useLottieAsset(lottieAsset);

  useEffect(() => {
    void loadLottieAsset("dog-walking");
  }, []);

  useEffect(() => {
    if (state === "complete" && successRef.current) {
      successRef.current.goToAndPlay(0, true);
    }
  }, [state, lottieData]);

  useEffect(() => {
    if (current > prevCurrentRef.current && state === "scanning") {
      setBounceIndex(current - 1);
      const timer = window.setTimeout(() => setBounceIndex(null), 650);
      prevCurrentRef.current = current;
      return () => window.clearTimeout(timer);
    }
    prevCurrentRef.current = current;
  }, [current, state]);

  const percentLabel = useMemo(() => {
    if (state === "complete" && total > 1) return `${total}/${total}`;
    if (state !== "scanning" || total <= 1) return null;
    return `${current}/${total}`;
  }, [state, current, total]);

  const filledCount = state === "complete" ? pawSlots : state === "error" ? Math.max(0, current - 1) : current;

  return (
    <div
      className={`passport-scan-anim passport-scan-anim--${state}${reducedMotion ? " passport-scan-anim--reduced" : ""}`}
      role="img"
      aria-label={ariaLabel}
    >
      <div className="passport-scan-anim__stage">
        {showPreviews ? (
          <div className="passport-scan-anim__previews" aria-hidden="true">
            {previews.map((src) => (
              <img key={src} src={src} alt="" />
            ))}
          </div>
        ) : null}

        {state === "idle" ? (
          <div className="passport-scan-anim__idle-doc">
            <DocumentIcon className="passport-scan-anim__doc-icon" />
            {!reducedMotion ? <span className="passport-scan-anim__scan-beam" aria-hidden="true" /> : null}
          </div>
        ) : null}

        {state === "scanning" ? (
          <>
            <ScanScenePlaceholder reducedMotion={reducedMotion} />
            {lottieData ? (
              <Suspense fallback={null}>
                <LottiePlayer
                  animationData={lottieData}
                  loop={!reducedMotion}
                  autoplay={!reducedMotion}
                  className="passport-scan-anim__lottie passport-scan-anim__lottie--scan"
                />
              </Suspense>
            ) : null}
          </>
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
          <SadPawIcon className="passport-scan-anim__sad-paw" />
        ) : null}

        {percentLabel ? (
          <span className="passport-scan-anim__badge" aria-hidden="true">
            {percentLabel}
          </span>
        ) : null}
      </div>

      {showTrail ? (
        <div className="passport-scan-anim__trail" aria-hidden="true">
          <div className="passport-scan-anim__trail-rail">
            <div
              className="passport-scan-anim__trail-fill"
              style={{ "--trail-progress": String(ratio) } as CSSProperties}
            />
          </div>
          <div className="passport-scan-anim__paws">
            {Array.from({ length: pawSlots }, (_, i) => {
              const filled = i < filledCount;
              const isCurrent = state === "scanning" && i === current - 1;
              const justBounced = bounceIndex === i && !reducedMotion;

              return (
                <PawIcon
                  key={i}
                  className={[
                    "passport-scan-anim__paw",
                    filled ? "passport-scan-anim__paw--filled" : "",
                    isCurrent && !reducedMotion ? "passport-scan-anim__paw--current" : "",
                    justBounced ? "passport-scan-anim__paw--bounce" : "",
                    state === "complete" ? "passport-scan-anim__paw--success" : "",
                    state === "error" && filled ? "passport-scan-anim__paw--error-lit" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                />
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
