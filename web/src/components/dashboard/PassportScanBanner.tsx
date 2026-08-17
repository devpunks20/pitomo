import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { scanPassportFiles } from "../../api/passportScanApi";
import { useLocale } from "../../context/LocaleContext";
import { useToast } from "../../context/ToastContext";
import type { PetPayload } from "../../types";
import { ocrToPetPayload } from "../../utils/scanUtils";
import {
  PassportScanAnimation,
  type PassportScanAnimationState,
} from "./PassportScanAnimation";

type PassportScanBannerProps = {
  onPrefill: (payload: PetPayload, photoFile?: File) => void;
  disabled?: boolean;
};

type ScanState = "idle" | "uploading" | "processing" | "done" | "error";

function toAnimationState(state: ScanState): PassportScanAnimationState {
  if (state === "uploading" || state === "processing") return "scanning";
  if (state === "done") return "complete";
  if (state === "error") return "error";
  return "idle";
}

export function PassportScanBanner({ onPrefill, disabled }: PassportScanBannerProps) {
  const { tr } = useLocale();
  const { showSuccess, showErrorFrom } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<ScanState>("idle");
  const [previews, setPreviews] = useState<string[]>([]);
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null);
  const [lastProgress, setLastProgress] = useState<{ current: number; total: number } | null>(null);

  useEffect(() => {
    return () => {
      previews.forEach((src) => URL.revokeObjectURL(src));
    };
  }, [previews]);

  const onFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0 || disabled) return;

    setPreviews((prev) => {
      prev.forEach((src) => URL.revokeObjectURL(src));
      return files
        .filter((f) => f.type.startsWith("image/"))
        .slice(0, 4)
        .map((f) => URL.createObjectURL(f));
    });

    setState("uploading");
    setLastProgress(null);
    setProgress({ current: 0, total: files.length });
    try {
      setState("processing");
      const { ocr, photoFile } = await scanPassportFiles(files, (current, total) => {
        const next = { current, total };
        setProgress(next);
        setLastProgress(next);
      });

      const payload = ocrToPetPayload(ocr, tr);
      onPrefill(payload, photoFile);
      setState("done");
      showSuccess("scan_success");
    } catch (e) {
      showErrorFrom(e);
      setState("error");
    } finally {
      setProgress(null);
    }
  };

  const busy = state === "uploading" || state === "processing";
  const animationState = toAnimationState(state);

  const statusText =
    state === "error"
      ? tr("scan_error")
      : busy
        ? progress && progress.total > 1
          ? tr("scan_passport_processing_page", {
              current: progress.current,
              total: progress.total,
            })
          : tr("scan_passport_processing")
        : state === "done"
          ? tr("scan_success")
          : tr("scan_passport_lead");

  const animationAriaLabel =
    animationState === "scanning" && progress
      ? tr("scan_anim_aria_scanning", {
          current: progress.current,
          total: progress.total,
        })
      : animationState === "complete"
        ? tr("scan_anim_aria_complete")
        : animationState === "error"
          ? tr("scan_anim_aria_error")
          : tr("scan_anim_aria_idle");

  return (
    <section className="passport-scan card" aria-busy={busy}>
      <div className="passport-scan__body">
        <div className="passport-scan__icon">
          <PassportScanAnimation
            state={animationState}
            current={progress?.current ?? lastProgress?.current ?? 0}
            total={progress?.total ?? lastProgress?.total ?? 1}
            previews={state === "done" ? previews : []}
            ariaLabel={animationAriaLabel}
          />
        </div>
        <div className="passport-scan__text">
          <h2 className="passport-scan__title">{tr("scan_passport_title")}</h2>
          <p className="passport-scan__lead muted" aria-live="polite">
            {statusText}
          </p>
        </div>
        <label className={`btn btn-primary passport-scan__btn${busy ? " passport-scan__btn--busy" : ""}`}>
          {busy ? tr("scan_passport_processing") : tr("scan_passport_btn")}
          <input
            ref={inputRef}
            type="file"
            accept="image/*,.pdf"
            multiple
            hidden
            disabled={disabled || busy}
            onChange={onFileChange}
          />
        </label>
      </div>
      {state === "done" ? (
        <p className="passport-scan__hint muted">{tr("scan_passport_hint")}</p>
      ) : null}
    </section>
  );
}
