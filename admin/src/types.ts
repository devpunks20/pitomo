export interface FieldSpec {
  name: string;
  type: "string" | "number" | "bool" | "datetime" | "date" | "text" | "json";
  label: string;
  column?: string;
  filterable?: boolean;
  searchable?: boolean;
  read_only?: boolean;
  read_only_create?: boolean;
  read_only_update?: boolean;
  list_default?: boolean;
  link_resource?: string;
  section?: string;
  widget?: string;
}

export interface ResourceMeta {
  name: string;
  label: string;
  fields: FieldSpec[];
  read_only?: boolean;
  soft_delete?: boolean;
  ordering?: string[];
}

export interface MetaResponse {
  resources: ResourceMeta[];
}

export interface ListResponse<T = Record<string, unknown>> {
  count: number;
  results: T[];
}

export interface AdminUser {
  id: number | string;
  tg_id?: string;
  username?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  photo_url?: string | null;
  is_admin: boolean;
}

export interface StatsOverview {
  users_total: number;
  users_new: number;
  pets_total: number;
  pets_new: number;
  scans_total: number;
  scans_new: number;
  scans_completed: number;
  scans_failed: number;
  scans_pending: number;
  scans_processing: number;
  vaccinations_total: number;
  treatments_total: number;
  operations_total: number;
  admins_total: number;
}

export interface TimeseriesPoint {
  date: string;
  [key: string]: string | number;
}

export interface StatsTimeseries {
  points: TimeseriesPoint[];
}

export interface ScansBreakdown {
  pending: number;
  processing: number;
  completed: number;
  failed: number;
}

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export type ThemePreference = "light" | "dark" | "system";

export type OCRProvider = "openai" | "ollama" | "paddleocr";

export interface OpenAIOCRConfig {
  enabled: boolean;
  api_key: string;
  model: string;
}

export interface OllamaOCRConfig {
  enabled: boolean;
  base_url: string;
  model: string;
  recognition_passes: number;
}

export interface PaddleOCRConfig {
  enabled: boolean;
  base_url: string;
}

export interface OCRSettings {
  active_provider: OCRProvider;
  openai: OpenAIOCRConfig;
  ollama: OllamaOCRConfig;
  paddleocr: PaddleOCRConfig;
}
