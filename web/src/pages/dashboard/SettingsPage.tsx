import { useState } from "react";
import { localeLabels } from "../../i18n/translations";
import { useLocale } from "../../context/LocaleContext";
import { useToast } from "../../context/ToastContext";
import type { Locale } from "../../types";

const locales: Locale[] = ["ru", "en", "kk", "zh"];

export function SettingsPage() {
  const { locale, setLocale, tr } = useLocale();
  const { showToast } = useToast();
  const [saving, setSaving] = useState(false);

  const onChange = async (next: Locale) => {
    setSaving(true);
    try {
      await setLocale(next);
    } catch {
      showToast(tr("error_save"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <header className="page-header">
        <h1>{tr("settings_title")}</h1>
      </header>

      <article className="card settings-card">
        <label className="form-field">
          <span>{tr("settings_locale")}</span>
          <select
            value={locale}
            disabled={saving}
            onChange={(e) => onChange(e.target.value as Locale)}
          >
            {locales.map((l) => (
              <option key={l} value={l}>
                {localeLabels[l]}
              </option>
            ))}
          </select>
        </label>
      </article>
    </div>
  );
}
