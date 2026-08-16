import { useState } from "react";
import { CustomSelect } from "../../components/ui/CustomSelect";
import { FormField } from "../../components/ui/FormField";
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

  const localeOptions = locales.map((l) => ({
    value: l,
    label: localeLabels[l],
  }));

  return (
    <div>
      <header className="page-header">
        <h1>{tr("settings_title")}</h1>
      </header>

      <article className="card settings-card">
        <FormField label={tr("settings_locale")}>
          <CustomSelect
            value={locale}
            onChange={(v) => onChange(v as Locale)}
            options={localeOptions}
            disabled={saving}
          />
        </FormField>
      </article>
    </div>
  );
}
