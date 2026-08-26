import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bot, Cpu, Download, Eye, EyeOff, RefreshCw, ScanLine } from "lucide-react";
import * as api from "../api";
import { Select, type SelectOption } from "../components/ui/Select";
import { LoaderInline } from "../components/ui/Loader";
import { ToggleSwitch } from "../components/ui/ToggleSwitch";
import { useToast } from "../context/ToastContext";
import { useI18n } from "../i18n";
import type { OCRProvider, OCRSettings } from "../types";

const DEFAULT_OLLAMA_BASE_URL = "http://pitomo-ollama:11434";
const DEFAULT_PADDLEOCR_BASE_URL = "http://pitomo-paddleocr:8080";
const DEFAULT_RECOGNITION_PASSES = 2;

const PASS_OPTIONS: SelectOption[] = Array.from({ length: 8 }, (_, i) => {
  const n = i + 1;
  return { value: String(n), label: String(n) };
});

function clampPasses(n: number): number {
  if (!Number.isFinite(n) || n < 1) return DEFAULT_RECOGNITION_PASSES;
  if (n > 8) return 8;
  return Math.round(n);
}

function isOllamaModelInstalled(installed: string[], model: string): boolean {
  const want = model.trim().toLowerCase();
  if (!want) return false;
  return installed.some((name) => {
    const got = name.trim().toLowerCase();
    return got === want || got.startsWith(`${want}-`);
  });
}

/** OpenAI vision models, cheapest → most expensive. IDs must match backend OpenAIModels. */
const OPENAI_MODEL_IDS = [
  "gpt-4o-mini",
  "gpt-4.1-mini",
  "gpt-4o",
  "gpt-4.1",
  "gpt-5.4",
] as const;

type OpenAIModelId = (typeof OPENAI_MODEL_IDS)[number];

const OPENAI_MODEL_I18N: Record<
  OpenAIModelId,
  { label: string; cost: string }
> = {
  "gpt-4o-mini": { label: "ai_settings.model_gpt_4o_mini", cost: "ai_settings.cost_cheapest" },
  "gpt-4.1-mini": { label: "ai_settings.model_gpt_4_1_mini", cost: "ai_settings.cost_cheaper" },
  "gpt-4o": { label: "ai_settings.model_gpt_4o", cost: "ai_settings.cost_medium" },
  "gpt-4.1": { label: "ai_settings.model_gpt_4_1", cost: "ai_settings.cost_expensive" },
  "gpt-5.4": { label: "ai_settings.model_gpt_5_4", cost: "ai_settings.cost_most_expensive" },
};

const OLLAMA_MODELS = [
  { value: "qwen2.5vl:3b", label: "Qwen2.5-VL 3B", hintKey: "ai_settings.ollama_model_qwen3b" },
  { value: "qwen2.5vl:7b", label: "Qwen2.5-VL 7B", hintKey: "ai_settings.ollama_model_qwen7b" },
  { value: "llava:7b", label: "LLaVA 7B", hintKey: "ai_settings.ollama_model_llava7b" },
  { value: "minicpm-v", label: "MiniCPM-V", hintKey: "ai_settings.ollama_model_minicpm" },
  { value: "llava:latest", label: "LLaVA (latest)", hintKey: "ai_settings.ollama_model_llava_latest" },
] as const;

type ProviderCode = OCRProvider;

function isMaskedKey(key: string): boolean {
  return key.startsWith("sk-...");
}

function settingsFromServer(data: OCRSettings): OCRSettings {
  return {
    active_provider: data.active_provider,
    openai: {
      enabled: data.openai.enabled,
      api_key: data.openai.api_key ?? "",
      model: data.openai.model || "gpt-4o-mini",
    },
    ollama: {
      enabled: data.ollama.enabled,
      base_url: data.ollama.base_url || DEFAULT_OLLAMA_BASE_URL,
      model: data.ollama.model || "qwen2.5vl:3b",
      recognition_passes: clampPasses(data.ollama.recognition_passes ?? DEFAULT_RECOGNITION_PASSES),
    },
    paddleocr: {
      enabled: data.paddleocr.enabled,
      base_url: data.paddleocr.base_url || DEFAULT_PADDLEOCR_BASE_URL,
    },
  };
}

function applyActiveProvider(draft: OCRSettings, provider: ProviderCode): OCRSettings {
  return {
    ...draft,
    active_provider: provider,
    openai: { ...draft.openai, enabled: provider === "openai" },
    ollama: { ...draft.ollama, enabled: provider === "ollama" },
    paddleocr: { ...draft.paddleocr, enabled: provider === "paddleocr" },
  };
}

export default function AiSettingsPage() {
  const { t } = useI18n();
  const { showToast, showError } = useToast();
  const qc = useQueryClient();

  const [draft, setDraft] = useState<OCRSettings | null>(null);
  const [dirty, setDirty] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [apiKeyReplacing, setApiKeyReplacing] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);
  const [pullPercent, setPullPercent] = useState<number | null>(null);
  const [pullStatus, setPullStatus] = useState("");
  const pullAbortRef = useRef<AbortController | null>(null);

  const settingsQ = useQuery({
    queryKey: ["ocrSettings"],
    queryFn: () => api.getOCRSettings(),
  });

  const saved = settingsQ.data;

  const tagsQ = useQuery({
    queryKey: ["ollamaTags", saved?.ollama.base_url],
    queryFn: () => api.getOllamaTags(),
    enabled: Boolean(saved?.ollama.base_url),
    retry: false,
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    if (!saved || dirty) return;
    setDraft(settingsFromServer(saved));
    setApiKeyInput("");
    setApiKeyReplacing(false);
    setShowApiKey(false);
  }, [saved, dirty]);

  const hasStoredKey = useMemo(() => {
    if (!saved) return false;
    const key = saved.openai.api_key ?? "";
    return key !== "" && (isMaskedKey(key) || key.length > 8);
  }, [saved]);

  const maskedHint = saved?.openai.api_key?.trim() || "";

  const ollamaModelOptions = useMemo((): SelectOption[] => {
    const curated: SelectOption[] = OLLAMA_MODELS.map((m) => ({
      value: m.value,
      label: m.label,
      hint: t(m.hintKey),
    }));
    const current = draft?.ollama.model ?? "";
    if (current && !OLLAMA_MODELS.some((m) => m.value === current)) {
      return [
        {
          value: current,
          label: current,
          hint: t("ai_settings.ollama_model_legacy"),
        },
        ...curated,
      ];
    }
    return curated;
  }, [draft?.ollama.model, t]);

  const installedModels = useMemo(
    () => (tagsQ.data?.models ?? []).map((m) => m.name).filter(Boolean),
    [tagsQ.data],
  );

  const modelInstalled = useMemo(() => {
    if (!draft?.ollama.model || tagsQ.isError) return null;
    if (!tagsQ.isSuccess) return null;
    return isOllamaModelInstalled(installedModels, draft.ollama.model);
  }, [draft?.ollama.model, installedModels, tagsQ.isError, tagsQ.isSuccess]);

  const saveMut = useMutation({
    mutationFn: async () => {
      if (!draft) throw new Error("no draft");
      const payload: OCRSettings = {
        ...draft,
        ollama: {
          ...draft.ollama,
          recognition_passes: clampPasses(draft.ollama.recognition_passes),
        },
      };

      if (apiKeyReplacing && apiKeyInput.trim()) {
        payload.openai.api_key = apiKeyInput.trim();
      } else if (hasStoredKey && !apiKeyReplacing) {
        payload.openai.api_key = maskedHint || "";
      } else {
        payload.openai.api_key = apiKeyInput.trim();
      }

      return api.putOCRSettings(payload);
    },
    onSuccess: (updated) => {
      setDirty(false);
      setDraft(settingsFromServer(updated));
      setApiKeyInput("");
      setApiKeyReplacing(false);
      setShowApiKey(false);
      showToast(t("ai_settings.saved"), "ok");
      void qc.invalidateQueries({ queryKey: ["ocrSettings"] });
      void qc.invalidateQueries({ queryKey: ["ollamaTags"] });
    },
    onError: (e: Error) => showError(e),
  });

  const pullMut = useMutation({
    mutationFn: async (model: string) => {
      pullAbortRef.current?.abort();
      const ac = new AbortController();
      pullAbortRef.current = ac;
      setPullPercent(0);
      setPullStatus("");
      await api.pullOllamaModel(
        model,
        (ev) => {
          if (ev.phase === "progress") {
            if (typeof ev.percent === "number" && ev.percent > 0) {
              setPullPercent(Math.min(100, Math.round(ev.percent)));
            }
            if (ev.status) setPullStatus(ev.status);
          } else if (ev.phase === "done") {
            setPullPercent(100);
            setPullStatus(ev.message || "");
          }
        },
        ac.signal,
      );
    },
    onSuccess: () => {
      showToast(t("ai_settings.ollama_pull_done"), "ok");
      void qc.invalidateQueries({ queryKey: ["ollamaTags"] });
      setTimeout(() => {
        setPullPercent(null);
        setPullStatus("");
      }, 1200);
    },
    onError: (e: Error) => {
      setPullPercent(null);
      setPullStatus("");
      if (e.name === "AbortError") return;
      showError(e);
    },
  });

  const setProvider = (provider: ProviderCode) => {
    if (!draft) return;
    setDraft(applyActiveProvider(draft, provider));
    setDirty(true);
  };

  const handleToggle = (provider: ProviderCode, next: boolean) => {
    if (!draft) return;
    if (next) {
      setProvider(provider);
      return;
    }
    if (draft.active_provider === provider) return;
  };

  if (settingsQ.isPending) {
    return (
      <div className="space-y-3 animate-fade-up">
        <div className="h-8 w-56 rounded bg-[var(--color-surface2)]" />
        <div className="h-4 w-80 max-w-full rounded bg-[var(--color-surface2)]" />
        <div className="provider-stack">
          <div className="provider-card h-48" />
          <div className="provider-card h-48" />
          <div className="provider-card h-48" />
        </div>
      </div>
    );
  }

  if (settingsQ.isError) {
    return (
      <div className="space-y-3">
        <p className="text-[var(--color-danger)]">{(settingsQ.error as Error).message}</p>
        <button type="button" className="btn-primary" onClick={() => settingsQ.refetch()}>
          {t("common.retry")}
        </button>
      </div>
    );
  }

  if (!draft) return null;

  const openaiModelOptions: SelectOption[] = OPENAI_MODEL_IDS.map((id) => ({
    value: id,
    label: t(OPENAI_MODEL_I18N[id].label),
    hint: t(OPENAI_MODEL_I18N[id].cost),
  }));

  const cardClass = (provider: ProviderCode) =>
    [
      "provider-card",
      draft.active_provider === provider ? "provider-card--active" : "",
    ]
      .filter(Boolean)
      .join(" ");

  return (
    <div className="space-y-6 animate-fade-up max-w-5xl">
      <header>
        <h1 className="text-2xl font-semibold font-display">{t("ai_settings.title")}</h1>
        <p className="text-[var(--color-muted)] text-sm mt-1">{t("ai_settings.subtitle")}</p>
      </header>

      <p className="text-xs text-[var(--color-muted)] border border-[var(--color-border)] rounded-lg px-3 py-2 bg-[var(--color-surface2)]">
        {t("ai_settings.exclusive_hint")}
      </p>

      <div className="provider-stack">
        <section className={cardClass("openai")}>
          <div className="provider-card-top">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Bot className="w-4 h-4 text-[var(--color-accent)] shrink-0" />
                <span className="provider-title">{t("ai_settings.openai_title")}</span>
              </div>
              <div className="provider-code">openai</div>
            </div>
            <ToggleSwitch
              checked={draft.active_provider === "openai"}
              disabled={saveMut.isPending}
              aria-label={t("ai_settings.enable")}
              onChange={(next) => handleToggle("openai", next)}
            />
          </div>
          <p className="provider-hint">{t("ai_settings.openai_hint")}</p>

          <div className="provider-form">
            <div className="provider-field">
              <label htmlFor="oai-key">{t("ai_settings.api_key")}</label>
              {hasStoredKey && !apiKeyReplacing ? (
                <div className="provider-secret-row">
                  <div id="oai-key" className="provider-secret-saved" aria-live="polite">
                    <span className="provider-secret-saved-label">{t("ai_settings.api_key_saved")}</span>
                    <span className="provider-secret-saved-hint">{maskedHint}</span>
                  </div>
                  <button
                    type="button"
                    className="provider-secret-btn"
                    onClick={() => {
                      setApiKeyReplacing(true);
                      setApiKeyInput("");
                      setDirty(true);
                    }}
                  >
                    {t("ai_settings.api_key_replace")}
                  </button>
                </div>
              ) : (
                <div className="provider-secret-row">
                  <input
                    id="oai-key"
                    type={showApiKey ? "text" : "password"}
                    className="input-field !min-h-[2.35rem] !py-2"
                    value={apiKeyInput}
                    placeholder={t("ai_settings.api_key_ph")}
                    autoComplete="new-password"
                    spellCheck={false}
                    onChange={(e) => {
                      setApiKeyInput(e.target.value);
                      setDirty(true);
                    }}
                  />
                  <button
                    type="button"
                    className="provider-secret-btn"
                    aria-label={showApiKey ? t("ai_settings.secret_hide") : t("ai_settings.secret_show")}
                    onClick={() => setShowApiKey((v) => !v)}
                  >
                    {showApiKey ? (
                      <Eye className="w-4 h-4" aria-hidden />
                    ) : (
                      <EyeOff className="w-4 h-4" aria-hidden />
                    )}
                  </button>
                  {apiKeyReplacing ? (
                    <button
                      type="button"
                      className="provider-secret-btn text-xs px-2"
                      onClick={() => {
                        setApiKeyReplacing(false);
                        setApiKeyInput("");
                      }}
                    >
                      {t("common.cancel")}
                    </button>
                  ) : null}
                </div>
              )}
              <p className="provider-field-hint">{t("ai_settings.api_key_hint")}</p>
            </div>

            <div className="provider-field">
              <label htmlFor="oai-model">{t("ai_settings.model")}</label>
              <Select
                id="oai-model"
                value={draft.openai.model}
                disabled={saveMut.isPending}
                className="admin-select-wrap--block"
                aria-label={t("ai_settings.model")}
                options={openaiModelOptions}
                onChange={(e) => {
                  setDraft({ ...draft, openai: { ...draft.openai, model: e.target.value } });
                  setDirty(true);
                }}
              />
            </div>
          </div>
        </section>

        <section className={cardClass("ollama")}>
          <div className="provider-card-top">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-[var(--color-accent)] shrink-0" />
                <span className="provider-title">{t("ai_settings.ollama_title")}</span>
              </div>
              <div className="provider-code">ollama</div>
            </div>
            <ToggleSwitch
              checked={draft.active_provider === "ollama"}
              disabled={saveMut.isPending}
              aria-label={t("ai_settings.enable")}
              onChange={(next) => handleToggle("ollama", next)}
            />
          </div>
          <p className="provider-hint">{t("ai_settings.ollama_hint")}</p>

          <div className="provider-form">
            <div className="provider-field">
              <label htmlFor="ollama-url">{t("ai_settings.base_url")}</label>
              <input
                id="ollama-url"
                className="input-field !min-h-[2.35rem] !py-2"
                value={draft.ollama.base_url}
                placeholder={DEFAULT_OLLAMA_BASE_URL}
                autoComplete="off"
                spellCheck={false}
                onChange={(e) => {
                  setDraft({ ...draft, ollama: { ...draft.ollama, base_url: e.target.value } });
                  setDirty(true);
                }}
              />
              <p className="provider-field-hint">{t("ai_settings.ollama_base_url_hint")}</p>
            </div>
            <div className="provider-field">
              <label htmlFor="ollama-model">{t("ai_settings.model")}</label>
              <Select
                id="ollama-model"
                className="admin-select-wrap--block"
                value={draft.ollama.model}
                disabled={saveMut.isPending || pullMut.isPending}
                options={ollamaModelOptions}
                aria-label={t("ai_settings.model")}
                onChange={(e) => {
                  setDraft({ ...draft, ollama: { ...draft.ollama, model: e.target.value } });
                  setDirty(true);
                }}
              />
              <p className="provider-field-hint">{t("ai_settings.ollama_model_hint")}</p>
            </div>

            <div className="provider-field">
              <span className="provider-field-label">{t("ai_settings.ollama_download")}</span>
              <div className="provider-ollama-actions">
                <button
                  type="button"
                  className="btn-ghost provider-ollama-btn"
                  disabled={pullMut.isPending || !draft.ollama.model || modelInstalled === true}
                  onClick={() => pullMut.mutate(draft.ollama.model)}
                >
                  {pullMut.isPending ? (
                    <LoaderInline showLabel label={t("ai_settings.ollama_pulling")} />
                  ) : (
                    <>
                      <Download className="w-3.5 h-3.5" aria-hidden />
                      {t("ai_settings.ollama_pull")}
                    </>
                  )}
                </button>
                <button
                  type="button"
                  className="btn-ghost provider-ollama-btn"
                  disabled={pullMut.isPending || tagsQ.isFetching}
                  onClick={() => void tagsQ.refetch()}
                  aria-label={t("ai_settings.ollama_pull_refresh")}
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${tagsQ.isFetching ? "animate-spin" : ""}`} aria-hidden />
                  {t("ai_settings.ollama_pull_refresh")}
                </button>
              </div>
              {modelInstalled === true ? (
                <p className="provider-field-hint provider-status--ok">
                  {t("ai_settings.ollama_model_status_installed")}
                </p>
              ) : modelInstalled === false ? (
                <p className="provider-field-hint provider-status--warn">
                  {t("ai_settings.ollama_model_status_missing")}
                </p>
              ) : tagsQ.isError ? (
                <p className="provider-field-hint provider-status--warn">
                  {t("ai_settings.ollama_unreachable")}
                </p>
              ) : tagsQ.isFetching ? (
                <p className="provider-field-hint">{t("common.loading")}</p>
              ) : (
                <p className="provider-field-hint">{t("ai_settings.ollama_model_status_unknown")}</p>
              )}
              {pullPercent != null ? (
                <div
                  className="provider-pull-progress"
                  role="progressbar"
                  aria-valuenow={pullPercent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div className="provider-pull-progress-bar" style={{ width: `${pullPercent}%` }} />
                  <span className="provider-pull-progress-label">
                    {pullPercent}%{pullStatus ? ` — ${pullStatus}` : ""}
                  </span>
                </div>
              ) : null}
            </div>

            <div className="provider-field">
              <label htmlFor="ollama-passes">{t("ai_settings.recognition_passes")}</label>
              <Select
                id="ollama-passes"
                className="admin-select-wrap--block"
                value={String(clampPasses(draft.ollama.recognition_passes))}
                disabled={saveMut.isPending}
                options={PASS_OPTIONS}
                aria-label={t("ai_settings.recognition_passes")}
                onChange={(e) => {
                  setDraft({
                    ...draft,
                    ollama: {
                      ...draft.ollama,
                      recognition_passes: clampPasses(Number(e.target.value)),
                    },
                  });
                  setDirty(true);
                }}
              />
              <p className="provider-field-hint">{t("ai_settings.recognition_passes_hint")}</p>
            </div>
          </div>
        </section>

        <section className={cardClass("paddleocr")}>
          <div className="provider-card-top">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <ScanLine className="w-4 h-4 text-[var(--color-accent)] shrink-0" />
                <span className="provider-title">{t("ai_settings.paddleocr_title")}</span>
              </div>
              <div className="provider-code">paddleocr</div>
            </div>
            <ToggleSwitch
              checked={draft.active_provider === "paddleocr"}
              disabled={saveMut.isPending}
              aria-label={t("ai_settings.enable")}
              onChange={(next) => handleToggle("paddleocr", next)}
            />
          </div>
          <p className="provider-hint">{t("ai_settings.paddleocr_hint")}</p>

          <div className="provider-form">
            <div className="provider-field">
              <label htmlFor="paddleocr-url">{t("ai_settings.base_url")}</label>
              <input
                id="paddleocr-url"
                className="input-field !min-h-[2.35rem] !py-2"
                value={draft.paddleocr.base_url}
                placeholder={DEFAULT_PADDLEOCR_BASE_URL}
                autoComplete="off"
                spellCheck={false}
                onChange={(e) => {
                  setDraft({
                    ...draft,
                    paddleocr: { ...draft.paddleocr, base_url: e.target.value },
                  });
                  setDirty(true);
                }}
              />
              <p className="provider-field-hint">{t("ai_settings.paddleocr_base_url_hint")}</p>
            </div>
          </div>

          <p className="text-xs text-[var(--color-muted)]">{t("ai_settings.paddleocr_note")}</p>
        </section>
      </div>

      <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[var(--color-border)]">
        <button
          type="button"
          className="btn-primary"
          disabled={!dirty || saveMut.isPending}
          onClick={() => saveMut.mutate()}
        >
          {saveMut.isPending ? t("common.saving") : t("record.save")}
        </button>
        {dirty ? (
          <span className="text-xs text-[var(--color-muted)]">{t("ai_settings.unsaved")}</span>
        ) : null}
        <span className="text-xs text-[var(--color-muted)]">
          {t("ai_settings.active")}:{" "}
          <strong className="text-[var(--color-fg)]">{draft.active_provider}</strong>
        </span>
      </div>
    </div>
  );
}
