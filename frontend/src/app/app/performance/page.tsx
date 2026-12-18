"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import {
  ArrowRight,
  BarChart3,
  DollarSign,
  MousePointerClick,
  Sparkles,
  TrendingUp,
  Upload,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import {
  EmptyState,
  GlassCard,
  MetricCard,
  PrimaryButton,
  ScoreBadge,
  StatusIndicator,
} from "@/components/ui";
import { apiFetch, type PerformanceCorrelationResponse } from "@/lib/api";

interface PerfSummary {
  has_data: boolean;
  message?: string;
  record_count?: number;
  totals?: {
    impressions: number;
    clicks: number;
    conversions: number;
    spend: number;
    revenue: number;
    ctr: number;
    cpc: number;
    cpm: number;
    cvr: number;
    roas: number;
  };
}

interface PerfRecord {
  id: string;
  creative_label: string;
  platform: string;
  date_label: string;
  impressions: number;
  clicks: number;
  conversions: number;
  spend: number;
  revenue: number;
  ctr: number;
  cpc: number;
  cvr: number;
  roas: number;
}

export default function PerformancePage() {
  const [workspaceId, setWorkspaceId] = useState("");
  const [summary, setSummary] = useState<PerfSummary | null>(null);
  const [records, setRecords] = useState<PerfRecord[]>([]);
  const [correlations, setCorrelations] = useState<PerformanceCorrelationResponse | null>(null);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const loadData = useCallback(async (wsId: string) => {
    setWorkspaceId(wsId);
    const [sum, recs, corr] = await Promise.all([
      apiFetch<PerfSummary>(`/performance/summary?workspace_id=${wsId}`),
      apiFetch<PerfRecord[]>(`/performance/records?workspace_id=${wsId}`),
      apiFetch<PerformanceCorrelationResponse>(`/performance/correlations?workspace_id=${wsId}`),
    ]);
    setSummary(sum);
    setRecords(recs);
    setCorrelations(corr);
  }, []);

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !workspaceId) return;
    setUploading(true);
    setMsg(null);
    try {
      const form = new FormData();
      form.append("workspace_id", workspaceId);
      form.append("source_name", file.name);
      form.append("currency", "USD");
      form.append("file", file);
      const res = await apiFetch<{ row_count: number }>("/performance/imports", {
        method: "POST",
        body: form,
      });
      setMsg(`Imported ${res.row_count} real campaign rows from ${file.name}.`);
      await loadData(workspaceId);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "CSV upload failed.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  return (
    <AppShell onWorkspaceReady={loadData}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              Real Campaign Results &amp; Learnings
            </h1>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Import real campaign CSVs and connect creative Ad Health Scores to actual CTR, CVR,
              and ROAS. Zero fabricated metrics.
            </p>
          </div>
          <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-[var(--accent)] px-4 text-xs font-semibold text-white shadow-[0_6px_18px_rgba(255,120,73,0.28)] transition hover:bg-[var(--accent-bright)]">
            <Upload className="h-4 w-4" />
            <span>{uploading ? "Importing..." : "Import Campaign CSV"}</span>
            <input type="file" accept=".csv,text/csv" onChange={handleCsvUpload} className="hidden" />
          </label>
        </div>

        {msg && (
          <div className="rounded-xl border border-[var(--accent-border)] bg-[var(--accent-bg)] px-4 py-3 text-xs font-medium text-[var(--accent-bright)]">
            {msg}
          </div>
        )}

        {summary?.has_data && summary.totals ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <MetricCard
                label="Blended ROAS"
                value={`${summary.totals.roas.toFixed(2)}x`}
                sublabel={`$${summary.totals.revenue.toLocaleString()} rev on $${summary.totals.spend.toLocaleString()} spend`}
                tone="success"
                icon={<DollarSign className="h-4 w-4" />}
              />
              <MetricCard
                label="Real CTR"
                value={`${summary.totals.ctr.toFixed(2)}%`}
                sublabel={`${summary.totals.clicks.toLocaleString()} clicks / ${summary.totals.impressions.toLocaleString()} imp`}
                tone="accent"
                icon={<MousePointerClick className="h-4 w-4" />}
              />
              <MetricCard
                label="Conversion Rate (CVR)"
                value={`${summary.totals.cvr.toFixed(2)}%`}
                sublabel={`${summary.totals.conversions.toLocaleString()} total conversions`}
                icon={<TrendingUp className="h-4 w-4" />}
              />
              <MetricCard
                label="Blended CPC"
                value={`$${summary.totals.cpc.toFixed(2)}`}
                sublabel={`CPM $${summary.totals.cpm.toFixed(2)}`}
                icon={<BarChart3 className="h-4 w-4" />}
              />
            </div>

            {/* Priority Feature #5: Learn from Real Campaign Results */}
            {correlations && (
              <GlassCard className="p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-[var(--accent-bright)]" />
                    <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                      Learn from Real Campaign Results — Creative vs. Performance Correlation
                    </h2>
                  </div>
                  <StatusIndicator
                    status={correlations.has_correlations ? "success" : "info"}
                    label={`${correlations.matched_count} matched creatives`}
                  />
                </div>

                <p className="mt-2 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-bg)] px-4 py-3 text-xs leading-relaxed text-[var(--text-primary)]">
                  {correlations.summary_insight}
                </p>

                {correlations.dimension_learnings.length > 0 && (
                  <div className="mt-5">
                    <div className="mb-2.5 text-xs font-medium text-[var(--text-secondary)]">
                      Which Creative Dimensions Drive Higher Real CTR &amp; ROAS in Your Account
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {correlations.dimension_learnings.map((d) => (
                        <div
                          key={d.dimension}
                          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3.5 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[var(--text-primary)]">
                              {d.label}
                            </span>
                            <span
                              className={`font-semibold tabular-nums ${
                                d.ctr_lift_pts > 0 ? "text-[var(--success)]" : "text-[var(--text-muted)]"
                              }`}
                            >
                              {d.ctr_lift_pts > 0 ? `+${d.ctr_lift_pts}pp CTR` : `${d.ctr_lift_pts}pp`}
                            </span>
                          </div>
                          <div className="mt-2 flex items-center justify-between text-[11px] text-[var(--text-secondary)] tabular-nums">
                            <span>High-scoring ads: {d.high_score_avg_ctr}% CTR ({d.high_score_avg_roas}x)</span>
                          </div>
                          <div className="mt-0.5 text-[11px] text-[var(--text-muted)] tabular-nums">
                            Lower-scoring ads: {d.low_score_avg_ctr}% CTR ({d.low_score_avg_roas}x)
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {correlations.matched_creatives.length > 0 && (
                  <div className="mt-5 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                        <tr>
                          <th className="py-2 pr-4 font-medium">Creative</th>
                          <th className="py-2 px-3 font-medium">Health Score</th>
                          <th className="py-2 px-3 font-medium">Real CTR</th>
                          <th className="py-2 px-3 font-medium">Real CVR</th>
                          <th className="py-2 px-3 font-medium">Real ROAS</th>
                          <th className="py-2 pl-3 text-right font-medium">Autopsy</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-subtle)]">
                        {correlations.matched_creatives.map((m) => (
                          <tr key={m.creative_id} className="hover:bg-[var(--bg-hover)]">
                            <td className="py-3 pr-4 font-medium text-[var(--text-primary)]">
                              {m.title}
                              <span className="ml-2 text-[10px] uppercase text-[var(--text-muted)]">
                                {m.platform}
                              </span>
                            </td>
                            <td className="py-3 px-3">
                              <ScoreBadge score={m.overall_score} grade={m.grade} size="sm" />
                            </td>
                            <td className="py-3 px-3 tabular-nums">{m.ctr.toFixed(2)}%</td>
                            <td className="py-3 px-3 tabular-nums">{m.cvr.toFixed(2)}%</td>
                            <td className="py-3 px-3 font-semibold text-[var(--success)] tabular-nums">
                              {m.roas.toFixed(2)}x
                            </td>
                            <td className="py-3 pl-3 text-right">
                              <Link
                                href={`/app/analyses/${m.analysis_id}`}
                                className="inline-flex items-center gap-1 font-medium text-[var(--accent-bright)] hover:underline"
                              >
                                Inspect <ArrowRight className="h-3 w-3" />
                              </Link>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </GlassCard>
            )}

            {/* Imported Rows Table */}
            <GlassCard className="p-6">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Imported Campaign Rows ({records.length})
              </h2>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                    <tr>
                      <th className="py-2 pr-4 font-medium">Creative Label</th>
                      <th className="py-2 px-3 font-medium">Platform</th>
                      <th className="py-2 px-3 font-medium">Impressions</th>
                      <th className="py-2 px-3 font-medium">Clicks</th>
                      <th className="py-2 px-3 font-medium">CTR</th>
                      <th className="py-2 px-3 font-medium">Spend</th>
                      <th className="py-2 pl-3 font-medium">ROAS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)] tabular-nums">
                    {records.map((r) => (
                      <tr key={r.id} className="hover:bg-[var(--bg-hover)]">
                        <td className="py-3 pr-4 font-medium text-[var(--text-primary)]">
                          {r.creative_label}
                        </td>
                        <td className="py-3 px-3 uppercase text-[var(--text-secondary)]">
                          {r.platform}
                        </td>
                        <td className="py-3 px-3">{r.impressions.toLocaleString()}</td>
                        <td className="py-3 px-3">{r.clicks.toLocaleString()}</td>
                        <td className="py-3 px-3">{r.ctr.toFixed(2)}%</td>
                        <td className="py-3 px-3">${r.spend.toFixed(2)}</td>
                        <td className="py-3 pl-3 font-semibold text-[var(--success)]">
                          {r.roas.toFixed(2)}x
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </GlassCard>
          </>
        ) : (
          <EmptyState
            title="No campaign CSV imported yet"
            description="Upload a CSV with columns creative_label, platform, date, impressions, clicks, conversions, spend, revenue to unlock real campaign correlation insights."
          />
        )}
      </div>
    </AppShell>
  );
}
