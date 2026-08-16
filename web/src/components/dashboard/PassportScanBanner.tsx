import { useRef, useState, type ChangeEvent } from "react";
import { scanPassportFiles } from "../../api/passportScanApi";
import { useLocale } from "../../context/LocaleContext";
import { useToast } from "../../context/ToastContext";
import type { PetPayload } from "../../types";
import { ocrToPetPayload } from "../../utils/scanUtils";

type PassportScanBannerProps = {
  onPrefill: (payload: PetPayload, photoFile?: File) => void;
  disabled?: boolean;
};

type ScanState = "idle" | "uploading" | "processing" | "done";

export function PassportScanBanner({ onPrefill, disabled }: PassportScanBannerProps) {
  const { tr } = useLocale();
  const { showSuccess, showErrorFrom } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<ScanState>("idle");
  const [previews, setPreviews] = useState<string[]>([]);
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null);

  const onFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0 || disabled) return;

    setPreviews(
      files
        .filter((f) => f.type.startsWith("image/"))
        .slice(0, 4)
        .map((f) => URL.createObjectURL(f)),
    );

    setState("uploading");
    setProgress({ current: 0, total: files.length });
    try {
      setState("processing");
      const { ocr, photoFile } = await scanPassportFiles(files, (current, total) => {
        setProgress({ current, total });
      });

      const payload = ocrToPetPayload(ocr, tr);
      onPrefill(payload, photoFile);
      setState("done");
      showSuccess("scan_success");
    } catch (e) {
      showErrorFrom(e);
      setState("idle");
      setPreviews([]);
    } finally {
      setProgress(null);
    }
  };

  const busy = state === "uploading" || state === "processing";

  const statusText = busy
    ? progress && progress.total > 1
      ? tr("scan_passport_processing_page", {
          current: progress.current,
          total: progress.total,
        })
      : tr("scan_passport_processing")
    : tr("scan_passport_lead");

  return (
    <section className="passport-scan card" aria-busy={busy}>
      <div className="passport-scan__body">
        <div className="passport-scan__icon" aria-hidden="true">
          {previews.length > 0 ? (
            <div className="passport-scan__previews">
              {previews.map((src) => (
                <img key={src} src={src} alt="" />
              ))}
            </div>
          ) : (
            "📄"
          )}
        </div>
        <div className="passport-scan__text">
          <h2 className="passport-scan__title">{tr("scan_passport_title")}</h2>
          <p className="passport-scan__lead muted">{statusText}</p>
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
