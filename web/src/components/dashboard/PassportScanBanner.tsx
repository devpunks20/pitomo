import { useRef, useState, type ChangeEvent } from "react";
import { uploadPassportScan, waitForPassportScan } from "../../api/passportScanApi";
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
  const { showToast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<ScanState>("idle");
  const [preview, setPreview] = useState("");

  const onFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || disabled) return;

    if (file.type.startsWith("image/")) {
      setPreview(URL.createObjectURL(file));
    } else {
      setPreview("");
    }

    setState("uploading");
    try {
      const created = await uploadPassportScan(file);
      setState("processing");
      const scan = await waitForPassportScan(created.id);

      if (scan.status === "failed") {
        showToast(scan.error_message || tr("scan_error"));
        setState("idle");
        return;
      }

      const ocr = scan.ocr_result ?? {};
      const payload = ocrToPetPayload(ocr, tr);
      onPrefill(payload, file.type.startsWith("image/") ? file : undefined);
      setState("done");
      showToast(tr("scan_success"));
    } catch {
      showToast(tr("scan_error"));
      setState("idle");
    }
  };

  const busy = state === "uploading" || state === "processing";

  return (
    <section className="passport-scan card" aria-busy={busy}>
      <div className="passport-scan__body">
        <div className="passport-scan__icon" aria-hidden="true">
          {preview ? <img src={preview} alt="" /> : "📄"}
        </div>
        <div className="passport-scan__text">
          <h2 className="passport-scan__title">{tr("scan_passport_title")}</h2>
          <p className="passport-scan__lead muted">
            {busy ? tr("scan_passport_processing") : tr("scan_passport_lead")}
          </p>
        </div>
        <label className={`btn btn-primary passport-scan__btn${busy ? " passport-scan__btn--busy" : ""}`}>
          {busy ? tr("scan_passport_processing") : tr("scan_passport_btn")}
          <input
            ref={inputRef}
            type="file"
            accept="image/*,.pdf"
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
