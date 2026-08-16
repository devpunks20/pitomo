import { CustomSelect } from "../../components/ui/CustomSelect";
import { FormField } from "../../components/ui/FormField";
import { localeLabels } from "../../i18n/translations";
import { useLocale } from "../../context/LocaleContext";
import { useTheme } from "../../context/ThemeContext";
import type { Locale, Theme } from "../../types";

const locales: Locale[] = ["ru", "en", "kk", "zh"];
const themes: Theme[] = ["light", "dark"];

export function SettingsPage() {
  const { locale, setLocale, tr } = useLocale();
  const { theme, setTheme } = useTheme();

  const localeOptions = locales.map((l) => ({
    value: l,
    label: localeLabels[l],
  }));

  const themeOptions = themes.map((t) => ({
    value: t,
    label: tr(t === "light" ? "theme_light" : "theme_dark"),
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
            onChange={(v) => setLocale(v as Locale)}
            options={localeOptions}
          />
        </FormField>
        <FormField label={tr("settings_theme")}>
          <CustomSelect
            value={theme}
            onChange={(v) => setTheme(v as Theme)}
            options={themeOptions}
          />
        </FormField>
      </article>
    </div>
  );
}
