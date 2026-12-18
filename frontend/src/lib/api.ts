export interface User {
  id: string;
  email: string;
  full_name: string;
  timezone: string;
  preferred_currency: string;
}

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  workspace_type: string;
  currency: string;
  agency_brand_name?: string | null;
  is_sample: boolean;
}

export interface Creative {
  id: string;
  workspace_id: string;
  brand_id?: string | null;
  title: string;
  creative_type: string;
  platform: string;
  objective: string;
  target_audience?: string | null;
  headline?: string | null;
  primary_text?: string | null;
  cta_text?: string | null;
  landing_page_url?: string | null;
  file_url?: string | null;
  thumbnail_url?: string | null;
  media_metadata: Record<string, unknown>;
  tags: string[];
  is_sample: boolean;
  created_at: string;
}

export interface AnalysisScore {
  id: string;
  dimension: string;
  label: string;
  score: number;
  confidence: number;
  rationale: string;
}

export interface Finding {
  id: string;
  title: string;
  dimension: string;
  severity: string;
  category: string;
  confidence: number;
  observation: string;
  location: string;
  why_it_matters: string;
  recommendation: string;
  metric_to_measure: string;
  timestamp_seconds?: number | null;
}

export type FindingItem = Finding;

export interface Analysis {
  id: string;
  workspace_id: string;
  creative_id: string;
  status: string;
  engine_version: string;
  ai_enriched: boolean;
  overall_score?: number | null;
  grade?: string | null;
  confidence?: number | null;
  summary?: string | null;
  data_notice: string;
  timeline_events: Array<{
    timestamp: number;
    start_sec?: number;
    end_sec?: number;
    label: string;
    severity?: "critical" | "warning" | "strength" | "info";
    status?: string;
    note: string;
    recommendation?: string;
  }>;
  created_at: string;
  completed_at?: string | null;
  scores: AnalysisScore[];
  findings: Finding[];
}

export interface PerformanceCorrelationResponse {
  has_correlations: boolean;
  matched_count: number;
  summary_insight: string;
  matched_creatives: Array<{
    creative_id: string;
    analysis_id: string;
    title: string;
    creative_type: string;
    platform: string;
    overall_score: number;
    grade?: string | null;
    impressions: number;
    clicks: number;
    conversions: number;
    spend: number;
    revenue: number;
    ctr: number;
    cvr: number;
    roas: number;
  }>;
  dimension_learnings: Array<{
    dimension: string;
    label: string;
    high_score_avg_ctr: number;
    low_score_avg_ctr: number;
    high_score_avg_roas: number;
    low_score_avg_roas: number;
    ctr_lift_pts: number;
    sample_size: number;
  }>;
}

export interface Variation {
  id: string;
  creative_id: string;
  angle: string;
  hook: string;
  headline: string;
  primary_text: string;
  cta_text: string;
  difference_explanation: string;
  hypothesis: string;
  is_saved: boolean;
}

export interface ReportItem {
  id: string;
  workspace_id: string;
  analysis_id?: string | null;
  title: string;
  report_type: string;
  agency_white_label: boolean;
  client_name?: string | null;
  created_at: string;
  shares: Array<{
    id: string;
    report_id: string;
    share_token: string;
    is_revoked: boolean;
  }>;
}

export interface SubscriptionInfo {
  workspace_id: string;
  plan_code: string;
  plan_name: string;
  status: string;
  monthly_analysis_limit: number;
  analyses_used_this_period: number;
  current_period_start: string;
  current_period_end?: string | null;
}

const TOKEN_KEY = "adautopsy_access_token";
const WORKSPACE_KEY = "adautopsy_workspace_id";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setSession(token: string, workspaceId?: string | null): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(TOKEN_KEY, token);
  if (workspaceId) {
    localStorage.setItem(WORKSPACE_KEY, workspaceId);
  }
}

export function getSavedWorkspaceId(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(WORKSPACE_KEY);
}

export function setSavedWorkspaceId(id: string): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(WORKSPACE_KEY, id);
}

export function clearSession(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(WORKSPACE_KEY);
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getToken();
  const headers = new Headers(options.headers || {});
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  if (!(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`/api/v1${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const err = await res.json();
      if (err?.detail) {
        message = typeof err.detail === "string" ? err.detail : JSON.stringify(err.detail);
      }
    } catch {
      // ignore non-JSON error
    }
    throw new Error(message);
  }

  if (res.status === 204) {
    return undefined as T;
  }
  return res.json() as Promise<T>;
}

export function formatCategoryLabel(category: string): string {
  return category
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}
