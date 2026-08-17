import { motion, useReducedMotion } from "framer-motion";
import { PetSvg } from "../PetSvg";

export type PassportScanAnimationState = "idle" | "scanning" | "complete" | "error";

type PassportScanAnimationProps = {
  state: PassportScanAnimationState;
  current?: number;
  total?: number;
  previews?: string[];
  ariaLabel: string;
};

function progressRatio(current: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(1, Math.max(0, current / total));
}

function PawIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden="true">
      <ellipse cx="8" cy="11" rx="3.5" ry="2.8" fill="currentColor" opacity="0.85" />
      <circle cx="4.5" cy="6.5" r="1.6" fill="currentColor" />
      <circle cx="8" cy="5" r="1.6" fill="currentColor" />
      <circle cx="11.5" cy="6.5" r="1.6" fill="currentColor" />
    </svg>
  );
}

function KennelIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="currentColor">
      <path d="M12 3L2 12h3v9h14v-9h3L12 3zm0 2.8L18.5 13H17v7H7v-7H5.5L12 5.8z" opacity="0.9" />
      <rect x="10" y="14" width="4" height="6" rx="0.5" opacity="0.55" />
    </svg>
  );
}

function DocumentIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="currentColor">
      <path d="M8 2h8l4 4v16a2 2 0 01-2 2H8a2 2 0 01-2-2V4a2 2 0 012-2zm6 1.5V8h4.5L14 3.5zM8 4v16h12V9h-5V4H8z" />
      <path d="M10 13h8v1.5H10V13zm0 3.5h6V18h-6v-1.5z" opacity="0.65" />
    </svg>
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
  const ratio =
    state === "complete" ? 1 : state === "scanning" ? progressRatio(current, total) : 0;
  const ringRadius = 26;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - ratio);
  const pawCount = Math.max(total, 1);
  const showPreviews = previews.length > 0 && state !== "scanning";
  const dogLeft = `${8 + ratio * 52}%`;

  return (
    <div
      className={`passport-scan-anim passport-scan-anim--${state}`}
      role="img"
      aria-label={ariaLabel}
    >
      <svg className="passport-scan-anim__ring" viewBox="0 0 64 64" aria-hidden="true">
        <circle
          className="passport-scan-anim__ring-track"
          cx="32"
          cy="32"
          r={ringRadius}
          fill="none"
          strokeWidth="3"
        />
        <circle
          className="passport-scan-anim__ring-progress"
          cx="32"
          cy="32"
          r={ringRadius}
          fill="none"
          strokeWidth="3"
          strokeDasharray={ringCircumference}
          strokeDashoffset={state === "idle" ? ringCircumference : ringOffset}
          strokeLinecap="round"
          transform="rotate(-90 32 32)"
        />
        {state === "scanning" && !reducedMotion && ratio < 1 ? (
          <circle
            className="passport-scan-anim__ring-pulse"
            cx="32"
            cy="32"
            r={ringRadius}
            fill="none"
            strokeWidth="3"
          />
        ) : null}
      </svg>

      <div className="passport-scan-anim__scene">
        {showPreviews ? (
          <div className="passport-scan-anim__previews" aria-hidden="true">
            {previews.map((src) => (
              <img key={src} src={src} alt="" />
            ))}
          </div>
        ) : null}

        <div className="passport-scan-anim__path">
          <div className="passport-scan-anim__ground" aria-hidden="true" />

          {state === "idle" ? (
            <>
              <DocumentIcon className="passport-scan-anim__doc" />
              <PetSvg kind="dog" pose="sit" className="passport-scan-anim__pet passport-scan-anim__pet--idle" />
            </>
          ) : null}

          {(state === "scanning" || state === "complete") && (
            <>
              <KennelIcon
                className={`passport-scan-anim__kennel${state === "complete" ? " passport-scan-anim__kennel--home" : ""}`}
              />
              {reducedMotion ? (
                <div className="passport-scan-anim__dog-wrap" style={{ left: dogLeft }}>
                  <PetSvg
                    kind="dog"
                    pose={state === "complete" ? "sit" : "walk"}
                    className="passport-scan-anim__pet"
                  />
                </div>
              ) : (
                <motion.div
                  className="passport-scan-anim__dog-wrap"
                  animate={{
                    left: dogLeft,
                    y: state === "scanning" ? [0, -2, 0, -1, 0] : 0,
                    rotate: state === "scanning" ? [0, -2, 0, 2, 0] : 0,
                  }}
                  transition={{
                    left: { duration: 0.55, ease: "easeOut" },
                    y: {
                      duration: 0.7,
                      repeat: state === "scanning" ? Infinity : 0,
                      ease: "easeInOut",
                    },
                    rotate: {
                      duration: 1.1,
                      repeat: state === "scanning" ? Infinity : 0,
                      ease: "easeInOut",
                    },
                  }}
                >
                  <PetSvg
                    kind="dog"
                    pose={state === "complete" ? "sit" : "walk"}
                    className="passport-scan-anim__pet"
                  />
                </motion.div>
              )}
              <div className="passport-scan-anim__paws" aria-hidden="true">
                {Array.from({ length: Math.min(pawCount, 8) }, (_, i) => {
                  const filled = state === "complete" || i < current;
                  return (
                    <PawIcon
                      key={i}
                      className={`passport-scan-anim__paw${filled ? " passport-scan-anim__paw--filled" : ""}`}
                    />
                  );
                })}
              </div>
            </>
          )}

          {state === "error" ? (
            <div className="passport-scan-anim__error-scene">
              <PetSvg kind="dog" pose="sit" className="passport-scan-anim__pet passport-scan-anim__pet--sad" />
              <span className="passport-scan-anim__error-mark" aria-hidden="true">
                !
              </span>
            </div>
          ) : null}

          {state === "complete" ? (
            <motion.span
              className="passport-scan-anim__check"
              aria-hidden="true"
              initial={reducedMotion ? false : { scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 420, damping: 22, delay: 0.15 }}
            >
              ✓
            </motion.span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
