import { useMutation, useQueryClient } from "@tanstack/react-query";
import { BrandWordmark } from "../components/BrandWordmark";
import * as api from "../api";
import { useI18n } from "../i18n";

export function DeniedPage() {
  const { t } = useI18n();
  const qc = useQueryClient();

  const lo = useMutation({
    mutationFn: () => api.logout(),
    onSuccess: () => {
      qc.clear();
      window.location.href = `${import.meta.env.BASE_URL}login`;
    },
  });

  return (
    <div className="app-atmosphere min-h-dvh flex flex-col items-center justify-center px-4 py-16 gap-6">
      <BrandWordmark size={48} subtitle="Admin" />
      <div className="surface p-6 sm:p-8 max-w-md w-full text-center space-y-4">
        <h1 className="font-display text-xl font-bold">{t("auth.denied")}</h1>
        <p className="text-sm text-muted-c">{t("auth.denied_body")}</p>
        <div className="flex flex-col sm:flex-row gap-2 justify-center">
          <button type="button" className="btn-primary" onClick={() => lo.mutate()}>
            {t("auth.logout")}
          </button>
          <a href="/" className="btn-ghost">
            {t("auth.back_product")}
          </a>
        </div>
      </div>
    </div>
  );
}

export default DeniedPage;
