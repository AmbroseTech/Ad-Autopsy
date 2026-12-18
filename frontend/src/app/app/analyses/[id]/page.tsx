"use client";

import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  FileDown,
  Info,
  Sparkles,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import {
  apiFetch,
  formatCategoryLabel,
  type Analysis,
  type Creative,
  type ReportItem,
  type Variation,
} from "@/lib/api";

const SEVERITY_STYLES: Record<string, string> = {
  critical: "border-rose-500/40 bg-rose-500/10 text-rose-300",
  high: "border-orange-500/40 bg-orange-500/10 text-orange-300",
  medium: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  low: "border-sky-500/40 bg-sky-500/10 text-sky-300",
  strength: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
};

export default function AnalysisReportPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const analysisId = params.id;

  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [creative, setCreative] = useState<Creative | null>(null);
  const [variations, setVariations] = useState<Variation[]>([]);
  const [generatingVars, setGeneratingVars] = useState(false);
  const [creatingReport, setCreatingReport] = useState(false);
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    if (!analysisId) return;
    try {
      const a = await apiFetch<Analysis>(`/analyses/${analysisId}`);
      setAnalysis(a);
      const [c, vars] = await Promise.all([
        apiFetch<Creative>(`/creatives/${a.creative_id}`),
        apiFetch<Variation[]>(`/creatives/${a.creative_id}/variations`),
      ]);
      setCreative(c);
      setVariations(vars);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load autopsy report.");
    }
  }, [analysisId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleGenerateVariations = async () => {
    if (!creative) return;
    setGeneratingVars(true);
    try {
      const fresh = await apiFetch<Variation[]>(`/creatives/${creative.id}/variations`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      setVariations((prev) => [...fresh, ...prev]);
    } finally {
      setGeneratingVars(false);
    }
  };

  const handleToggleSave = async (v: Variation) => {
    const updated = await apiFetch<Variation>(
      `/variations/${v.id}/save?saved=${!v.is_saved}`,
      { method: "PATCH" }
    );
    setVariations((prev) => prev.map((item) => (item.id === v.id ? updated : item)));
  };

  const handleExportPdf = async () => {
    if (!analysis) return;
    setCreatingReport(true);
    try {
      const rep = await apiFetch<ReportItem>("/reports", {
        method: "POST",
        body: JSON.stringify({
          workspace_id: analysis.workspace_id,
          analysis_id: analysis.id,
          agency_white_label: false,
        }),
      });
      router.push(`/app/reports?highlight=${rep.id}`);
    } finally {
      setCreatingReport(false);
    }
  };

  const scoreChartData = (analysis?.scores || []).map((s) => ({
    name: s.label.replace(" & ", "/").slice(0, 14),
    score: s.score,
  }));

  return (
    <AppShell>
      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-300">
          {error}
        </div>
      )}

      {analysis && (
        <div className="space-y-8">
          {/* Header Banner */}
          <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-slate-800 bg-[#111827] p-6">
            <div className="max-w-2xl">
              <div className="text-xs font-semibold uppercase tracking-wider text-indigo-400">
                Creative Autopsy Report &bull; {analysis.engine_version}
              </div>
              <h1 className="mt-1.5 text-2xl font-bold text-white">
                {creative?.title || "Creative Diagnostic"}
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">{analysis.summary}</p>
              <div className="mt-3 flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-2 text-xs text-slate-400">
                <Info className="h-4 w-4 shrink-0 text-sky-400" />
                <span>{analysis.data_notice}</span>
              </div>
            </div>

            <div className="flex flex-col items-end gap-3">
              <div className="rounded-2xl border border-indigo-500/40 bg-indigo-950/30 px-6 py-4 text-right">
                <div className="text-xs uppercase tracking-wider text-indigo-300">Ad Health Score</div>
                <div className="mt-1 text-4xl font-extrabold text-white">
                  {analysis.overall_score?.toFixed(1) ?? "—"}
                  <span className="ml-1.5 text-lg font-semibold text-emerald-400">
                    ({analysis.grade || "N/A"})
                  </span>
                </div>
                <div className="mt-1 text-xs text-slate-400">
                  Confidence: {Math.round((analysis.confidence || 0) * 100)}%
                </div>
              </div>
              <button
                onClick={handleExportPdf}
                disabled={creatingReport}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                <FileDown className="h-4 w-4" />
                {creatingReport ? "Generating PDF..." : "Export Executive PDF Report"}
              </button>
            </div>
          </div>

          {/* Preview + 10-Dimension Chart */}
          <div className="grid gap-6 lg:grid-cols-5">
            <div className="rounded-2xl border border-slate-800 bg-[#111827] p-5 lg:col-span-2">
              <h2 className="text-sm font-semibold text-white">Inspected Creative</h2>
              {creative?.file_url ? (
                <img
                  src={creative.file_url}
                  alt={creative.title}
                  className="mt-3 max-h-72 w-full rounded-xl border border-slate-800 object-contain bg-slate-950"
                />
              ) : (
                <div className="mt-3 rounded-xl border border-slate-800 bg-slate-900 p-6 text-xs text-slate-400">
                  Copy-only creative
                </div>
              )}
              <dl className="mt-4 space-y-2 text-xs">
                <div className="flex justify-between">
                  <dt className="text-slate-500">Platform</dt>
                  <dd className="font-medium capitalize text-slate-200">{creative?.platform}</dd>
                </div>
                {creative?.headline && (
                  <div>
                    <dt className="text-slate-500">Headline</dt>
                    <dd className="mt-0.5 text-slate-200">{creative.headline}</dd>
                  </div>
                )}
                {creative?.cta_text && (
                  <div className="flex justify-between">
                    <dt className="text-slate-500">CTA</dt>
                    <dd className="font-semibold text-indigo-300">{creative.cta_text}</dd>
                  </div>
                )}
              </dl>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-[#111827] p-5 lg:col-span-3">
              <h2 className="text-sm font-semibold text-white">10-Dimension Score Breakdown</h2>
              <div className="mt-3 h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={scoreChartData} margin={{ top: 10, right: 12, left: -16, bottom: 24 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis
                      dataKey="name"
                      tick={{ fill: "#94a3b8", fontSize: 10 }}
                      angle={-25}
                      textAnchor="end"
                      interval={0}
                    />
                    <YAxis domain={[0, 100]} tick={{ fill: "#94a3b8", fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#0f172a",
                        borderColor: "#334155",
                        fontSize: 12,
                      }}
                    />
                    <Bar dataKey="score" fill="#10b981" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Evidence-Backed Findings */}
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-white">
              Evidence-Backed Findings ({analysis.findings.length})
            </h2>
            <div className="space-y-3">
              {analysis.findings.map((f) => (
                <div
                  key={f.id}
                  className="rounded-2xl border border-slate-800 bg-[#111827] p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      {f.severity === "strength" ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                      ) : (
                        <AlertTriangle className="h-4 w-4 text-amber-400" />
                      )}
                      <h3 className="text-sm font-semibold text-white">{f.title}</h3>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span
                        className={`rounded-md border px-2 py-0.5 font-semibold uppercase ${
                          SEVERITY_STYLES[f.severity] || SEVERITY_STYLES.medium
                        }`}
                      >
                        {f.severity}
                      </span>
                      <span className="rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 text-slate-300">
                        {formatCategoryLabel(f.category)}
                      </span>
                      <span className="text-slate-400">
                        {Math.round(f.confidence * 100)}% confidence &bull; {f.location}
                      </span>
                    </div>
                  </div>
                  <div className="mt-3 grid gap-3 text-xs md:grid-cols-3">
                    <div className="rounded-xl bg-slate-900/70 p-3">
                      <div className="font-semibold text-slate-400">Observed</div>
                      <p className="mt-1 leading-relaxed text-slate-200">{f.observation}</p>
                    </div>
                    <div className="rounded-xl bg-slate-900/70 p-3">
                      <div className="font-semibold text-slate-400">Why It Matters</div>
                      <p className="mt-1 leading-relaxed text-slate-200">{f.why_it_matters}</p>
                    </div>
                    <div className="rounded-xl bg-indigo-950/30 p-3 ring-1 ring-indigo-500/20">
                      <div className="font-semibold text-indigo-300">Recommended Fix</div>
                      <p className="mt-1 leading-relaxed text-slate-100">{f.recommendation}</p>
                      <div className="mt-2 text-[11px] text-emerald-400">
                        Measure: {f.metric_to_measure}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* AI Improvement Studio */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-white">AI Creative Improvement Studio</h2>
                <p className="text-xs text-slate-400">
                  Generate testable headline, hook, and CTA alternatives across strategic angles.
                </p>
              </div>
              <button
                onClick={handleGenerateVariations}
                disabled={generatingVars}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                <Sparkles className="h-4 w-4" />
                {generatingVars ? "Generating..." : "Generate 5 Fresh Variations"}
              </button>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {variations.map((v) => (
                <div
                  key={v.id}
                  className="rounded-2xl border border-slate-800 bg-[#111827] p-5"
                >
                  <div className="flex items-center justify-between">
                    <span className="rounded-md bg-indigo-500/15 px-2.5 py-0.5 text-xs font-semibold text-indigo-300">
                      {v.angle}
                    </span>
                    <button
                      onClick={() => handleToggleSave(v)}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                        v.is_saved
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                      }`}
                    >
                      <Bookmark className="h-3.5 w-3.5" />
                      {v.is_saved ? "Saved" : "Save"}
                    </button>
                  </div>
                  <div className="mt-3 text-sm font-bold text-white">{v.headline}</div>
                  <div className="mt-1.5 text-xs font-medium text-indigo-300">Hook: {v.hook}</div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-300">{v.primary_text}</p>
                  <div className="mt-3 flex items-center justify-between border-t border-slate-800 pt-3 text-[11px]">
                    <span className="font-semibold text-emerald-400">CTA: {v.cta_text}</span>
                    <span className="text-slate-500">{v.difference_explanation}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
