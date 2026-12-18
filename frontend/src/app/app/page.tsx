"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Film,
  FlaskConical,
  Image as ImageIcon,
  Plus,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AppShell } from "@/components/AppShell";
import {
  EmptyState,
  GlassCard,
  MetricCard,
  ScoreBadge,
  StatusIndicator,
} from "@/components/ui";
import {
  apiFetch,
  type Analysis,
  type Creative,
  type PerformanceCorrelationResponse,
  type SubscriptionInfo,
} from "@/lib/api";

interface ExperimentSummary {
  id: string;
  name: string;
  status: string;
}

export default function DashboardPage() {
  const [analyses, setAnalyses] = useState<Analysis[]>([]);
  const [creatives, setCreatives] = useState<Creative[]>([]);
  const [experiments, setExperiments] = useState<ExperimentSummary[]>([]);
  const [sub, setSub] = useState<SubscriptionInfo | null>(null);
  const [correlations, setCorrelations] = useState<PerformanceCorrelationResponse | null>(null);
  const [range, setRange] = useState("30d");

  const loadWorkspace = useCallback(async (wsId: string) => {
    const [aList, cList, eList, sInfo, corr] = await Promise.all([
      apiFetch<Analysis[]>(`/analyses?workspace_id=${wsId}`),
      apiFetch<Creative[]>(`/creatives?workspace_id=${wsId}`),
      apiFetch<ExperimentSummary[]>(`/experiments?workspace_id=${wsId}`).catch(() => []),
      apiFetch<SubscriptionInfo>(`/billing/subscription?workspace_id=${wsId}`).catch(() => null),
      apiFetch<PerformanceCorrelationResponse>(`/performance/correlations?workspace_id=${wsId}`).catch(
        () => null
      ),
    ]);
    setAnalyses(aList);
    setCreatives(cList);
    setExperiments(eList);
    setSub(sInfo);
    setCorrelations(corr);
  }, []);

  const creativeMap = new Map(creatives.map((c) => [c.id, c]));
  const completed = analyses.filter((a) => a.status === "completed" && a.overall_score != null);
  const avgScore = completed.length
    ? Math.round(completed.reduce((acc, a) => acc + (a.overall_score || 0), 0) / completed.length)
    : null;
  const criticalCount = completed.reduce(
    (acc, a) => acc + a.findings.filter((f) => f.severity === "high" || f.severity === "critical").length,
    0
  );
  const activeExperiments = experiments.filter((e) => e.status === "running" || e.status === "draft").length;

  // Aggregate average score across the 10 dimensions
  const dimBuckets: Record<string, { label: string; sum: number; count: number }> = {};
  for (const a of completed) {
    for (const s of a.scores) {
      if (!dimBuckets[s.dimension]) {
        dimBuckets[s.dimension] = { label: s.label, sum: 0, count: 0 };
      }
      dimBuckets[s.dimension].sum += s.score;
      dimBuckets[s.dimension].count += 1;
    }
  }
  const chartData = Object.values(dimBuckets).map((d) => ({
    name: d.label.replace(" & ", " ").split(" ").slice(0, 2).join(" "),
    score: Math.round(d.sum / d.count),
  }));

  const topFindings = completed
    .flatMap((a) =>
      a.findings
        .filter((f) => f.severity === "high" || f.severity === "critical")
        .map((f) => ({ ...f, analysisId: a.id, creativeTitle: creativeMap.get(a.creative_id)?.title || "Creative" }))
    )
    .slice(0, 4);

  return (
    <AppShell onWorkspaceReady={loadWorkspace}>
      <div className="space-y-6">
        {/* Top Welcome & Controls */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              Creative Intelligence Overview
            </h1>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Evidence-backed diagnostics across your uploaded creatives, video timestamps, and real
              imported campaign data.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <select
              aria-label="Date range"
              value={range}
              onChange={(e) => setRange(e.target.value)}
              className="h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 text-xs font-medium text-[var(--text-secondary)] focus:border-[var(--accent)] focus:outline-none"
            >
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
              <option value="90d">Last 90 days</option>
              <option value="all">All time</option>
            </select>
            <Link
              href="/app/creatives"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 text-xs font-semibold text-white shadow-[0_6px_18px_rgba(255,120,73,0.28)] transition hover:bg-[var(--accent-bright)]"
            >
              <Plus className="h-3.5 w-3.5" />
              Analyze New Ad
            </Link>
          </div>
        </div>

        {/* 4 KPI Metric Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <MetricCard
            label="Creatives Analyzed"
            value={completed.length}
            sublabel={
              sub
                ? `${sub.analyses_used_this_period} / ${sub.monthly_analysis_limit} monthly allowance (${sub.plan_name})`
                : `${creatives.length} total assets in library`
            }
            icon={<ImageIcon className="h-4 w-4" />}
          />
          <MetricCard
            label="Average Health Score"
            value={avgScore !== null ? `${avgScore}/100` : "—"}
            sublabel="Across 10 deterministic dimensions"
            tone={avgScore !== null && avgScore >= 75 ? "success" : "accent"}
            icon={<TrendingUp className="h-4 w-4" />}
          />
          <MetricCard
            label="Critical Findings"
            value={criticalCount}
            sublabel="High-severity bottlenecks to fix first"
            tone={criticalCount > 0 ? "error" : "success"}
            icon={<AlertTriangle className="h-4 w-4" />}
          />
          <MetricCard
            label="Active Experiments"
            value={activeExperiments || experiments.length}
            sublabel={`${experiments.length} total A/B tests tracked`}
            tone="accent"
            icon={<FlaskConical className="h-4 w-4" />}
          />
        </div>

        {/* Chart + Campaign Learning Banner */}
        <div className="grid gap-6 lg:grid-cols-12">
          <GlassCard className="p-6 lg:col-span-7">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  10-Dimension Creative Health Profile
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  Workspace average across all completed autopsies
                </p>
              </div>
              <StatusIndicator status="info" label="Real workspace data" />
            </div>

            {chartData.length > 0 ? (
              <div className="mt-5 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 8, left: -20, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{ fill: "var(--text-muted)", fontSize: 10 }}
                      angle={-24}
                      textAnchor="end"
                      interval={0}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[0, 100]}
                      tick={{ fill: "var(--text-muted)", fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: "var(--bg-hover)" }}
                      contentStyle={{
                        backgroundColor: "var(--bg-card-solid)",
                        border: "1px solid var(--border-subtle)",
                        borderRadius: "12px",
                        fontSize: "12px",
                        color: "var(--text-primary)",
                      }}
                    />
                    <Bar dataKey="score" fill="var(--accent)" radius={[6, 6, 0, 0]} maxBarSize={32} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="mt-6">
                <EmptyState
                  title="No analyses yet"
                  description="Upload an image, video, or copy creative to generate your 10-dimension health profile."
                />
              </div>
            )}
          </GlassCard>

          {/* Insights & Recommendations Panel */}
          <GlassCard className="flex flex-col justify-between p-6 lg:col-span-5">
            <div>
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Priority Optimization Insights
                </h2>
                <Sparkles className="h-4 w-4 text-[var(--accent-bright)]" />
              </div>

              {correlations?.has_correlations && (
                <div className="mt-4 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-bg)] p-3.5 text-xs">
                  <div className="flex items-center gap-1.5 font-semibold text-[var(--accent-bright)]">
                    <BarChart3 className="h-3.5 w-3.5" />
                    <span>Real Campaign Learning ({correlations.matched_count} matched ads)</span>
                  </div>
                  <p className="mt-1 leading-relaxed text-[var(--text-primary)]">
                    {correlations.summary_insight}
                  </p>
                  <Link
                    href="/app/performance"
                    className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent-bright)] hover:underline"
                  >
                    Inspect creative-to-ROAS correlations <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              )}

              <div className="mt-4 space-y-2.5">
                {topFindings.length > 0 ? (
                  topFindings.map((f) => (
                    <Link
                      key={f.id}
                      href={`/app/analyses/${f.analysisId}`}
                      className="block rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3 transition hover:border-[var(--border-strong)]"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-medium text-[var(--text-primary)]">
                        <span className="truncate">{f.title}</span>
                        <span className="shrink-0 text-[10px] font-semibold uppercase text-[var(--error)]">
                          {f.severity}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-1 text-[11px] text-[var(--text-secondary)]">
                        {f.creativeTitle} &bull; {f.recommendation}
                      </p>
                    </Link>
                  ))
                ) : (
                  <p className="text-xs text-[var(--text-muted)]">
                    No high-severity bottlenecks flagged right now.
                  </p>
                )}
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-xs">
              <Link href="/app/battle" className="font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                Run Creative Battle &rarr;
              </Link>
              <Link href="/app/reports" className="font-medium text-[var(--accent-bright)] hover:underline">
                Export Agency PDF &rarr;
              </Link>
            </div>
          </GlassCard>
        </div>

        {/* Recent Analyses */}
        <GlassCard className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">Recent Autopsies</h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                Click any report to inspect evidence, video timestamps, and 5 AI replacement angles
              </p>
            </div>
            <Link
              href="/app/creatives"
              className="text-xs font-medium text-[var(--accent-bright)] hover:underline"
            >
              View full library &rarr;
            </Link>
          </div>

          <div className="mt-4 divide-y divide-[var(--border-subtle)]">
            {analyses.slice(0, 6).map((a) => {
              const c = creativeMap.get(a.creative_id);
              const isVideo = c?.creative_type === "video";
              return (
                <Link
                  key={a.id}
                  href={`/app/analyses/${a.id}`}
                  className="flex flex-wrap items-center justify-between gap-4 py-3.5 transition hover:bg-[var(--bg-hover)] -mx-2 rounded-xl px-2"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] text-[var(--accent-bright)]">
                      {isVideo ? <Film className="h-4 w-4" /> : <ImageIcon className="h-4 w-4" />}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-medium text-[var(--text-primary)]">
                          {c?.title || "Creative Autopsy"}
                        </span>
                        {isVideo && (
                          <span className="rounded-md border border-[var(--accent-border)] bg-[var(--accent-bg)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--accent-bright)]">
                            Video Timestamps
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-xs text-[var(--text-muted)]">
                        {(c?.platform || "meta").toUpperCase()} &bull; {a.findings.length} findings
                        &bull; {new Date(a.created_at).toLocaleDateString()}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <ScoreBadge score={a.overall_score} grade={a.grade} />
                    <ArrowRight className="h-4 w-4 text-[var(--text-muted)]" />
                  </div>
                </Link>
              );
            })}
          </div>
        </GlassCard>
      </div>
    </AppShell>
  );
}
