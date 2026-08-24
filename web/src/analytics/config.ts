export type AnalyticsIds = {
  gaMeasurementId: string;
  yandexMetrikaId: string;
};

function trimId(value: string | undefined): string {
  return (value ?? "").trim();
}

export function getAnalyticsIds(): AnalyticsIds {
  return {
    gaMeasurementId: trimId(import.meta.env.VITE_GA_MEASUREMENT_ID),
    yandexMetrikaId: trimId(import.meta.env.VITE_YANDEX_METRIKA_ID),
  };
}

export function isGaEnabled(): boolean {
  return getAnalyticsIds().gaMeasurementId.length > 0;
}

export function isMetrikaEnabled(): boolean {
  return getAnalyticsIds().yandexMetrikaId.length > 0;
}
