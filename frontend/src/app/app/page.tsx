"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowRight, CheckCircle2, Image as ImageIcon, Microscope, TrendingUp } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { apiFetch, type Analysis, type Creative, type SubscriptionInfo } from "@/lib/api";

export default function DashboardPage() {
  const [creatives, setCreatives] = useState<Creative[]>([]);
  const [analyses, setAnalyses] = useState<Analysis[]>([]);
  const [subscription, setSubscription] = useState<SubscriptionInfo | null>(null);
  const [loading, setLoading] = useState(true);

  const loadWorkspace = useCallback(async (wsId: string) => {
    setLoading(true);
    try {
      const [cList, aList, sub] = await Promise.all([
        apiFetch<Creative[]>(`/creatives?workspace_id=${wsId}`),
        apiFetch<Analysis[]>(`/analyses?workspace_id=${wsId}`),
        apiFetch<SubscriptionInfo>(`/billing/subscription?workspace_id=${wsId}`),
      ]);
      setCreatives(cList);
      setAnalyses(aList);
      setSubscription(sub);
    } finally {
      setLoading(false);
    }
  }, []);

  const completed = analyses.filter((a) => a.status === "completed" && a.overall_score != null);
  const avgScore =
    completed.length > 0
      ? (completed.reduce((sum, a) => sum + (a.overall_score || 0), 0) / completed.length).toFixed(1)
      : "—";

  const creativeMap = new Map(creatives.map((c) => [c.id, c]));

  // Aggregate average score by dimension across completed analyses
  const dimBuckets: Record<string, number[]> = {};
  for (const a of completed) {
    for (const s of a.scores || []) {
      dimBuckets[s.label] = dimBuckets[s.label] || [];
      dimBuckets[s.label].push(s.score);
    }
  }
  const chartData = Object.entries(dimBuckets).map(([label, vals]) => ({
    name: label.replace(" & ", "/").slice(0, 14),
    score: Math.round(vals.reduce((acc, v) => acc + v, 0) / vals.length),
  }));

  return (
    <AppShell onWorkspaceReady={loadWorkspace}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white">Creative Intelligence Overview</h1>
            <p className="mt-1 text-sm text-slate-400">
              Deterministic diagnostics, Ad Health Scores, and evidence-backed next steps.
            </p>
          </div>
          <Link
            href="/app/creatives"
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            Upload &amp; Analyze Ad
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {/* KPI Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-800 bg-[#111827] p-5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Average Ad Health Score</span>
              <TrendingUp className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="mt-2 text-3xl font-bold text-white">{avgScore}</div>
            <div className="mt-1 text-xs text-slate-500">Out of 100 across {completed.length} autopsies</div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#111827] p-5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Creative Library</span>
              <ImageIcon className="h-4 w-4 text-indigo-400" />
            </div>
            <div className="mt-2 text-3xl font-bold text-white">{creatives.length}</div>
            <div className="mt-1 text-xs text-slate-500">Images, videos &amp; copy assets</div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#111827] p-5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Completed Autopsies</span>
              <Microscope className="h-4 w-4 text-sky-400" />
            </div>
            <div className="mt-2 text-3xl font-bold text-white">{completed.length}</div>
            <div className="mt-1 text-xs text-slate-500">10-dimension evidence breakdowns</div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#111827] p-5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Monthly Allowance</span>
              <CheckCircle2 className="h-4 w-4 text-amber-400" />
            </div>
            <div className="mt-2 text-3xl font-bold text-white">
              {subscription
                ? `${subscription.analyses_used_this_period}/${subscription.monthly_analysis_limit}`
                : "—"}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              {subscription ? `${subscription.plan_name} Plan` : "Loading plan..."}
            </div>
          </div>
        </div>

        {/* Chart + Recent Autopsies */}
        <div className="grid gap-6 lg:grid-cols-5">
          <div className="rounded-2xl border border-slate-800 bg-[#111827] p-6 lg:col-span-3">
            <h2 className="text-base font-semibold text-white">
              Workspace 10-Dimension Health Profile
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Average score across analyzed creatives — target the lowest bars first.
            </p>
            <div className="mt-4 h-72 w-full">
              {chartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 10, right: 12, left: -16, bottom: 20 }}>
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
                        color: "#f8fafc",
                      }}
                    />
                    <Bar dataKey="score" fill="#6366f1" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-slate-500">
                  {loading ? "Loading scores..." : "Upload and analyze a creative to populate scores."}
                </div>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#111827] p-6 lg:col-span-2">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">Recent Autopsy Reports</h2>
              <Link href="/app/creatives" className="text-xs font-medium text-indigo-400 hover:text-indigo-300">
                View all
              </Link>
            </div>
            <div className="mt-4 space-y-3">
              {analyses.slice(0, 6).map((a) => {
                const creative = creativeMap.get(a.creative_id);
                return (
                  <Link
                    key={a.id}
                    href={`/app/analyses/${a.id}`}
                    className="block rounded-xl border border-slate-800 bg-slate-900/60 p-3.5 transition hover:border-indigo-500/50"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-medium text-white">
                        {creative?.title || "Creative Autopsy"}
                      </span>
                      <span className="shrink-0 rounded-md bg-indigo-500/15 px-2 py-0.5 text-xs font-bold text-indigo-300">
                        {a.overall_score != null ? `${a.overall_score.toFixed(0)} (${a.grade})` : a.status}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-xs text-slate-400">
                      <span className="capitalize">{creative?.platform || "ad"}</span>
                      <span>{a.findings?.length || 0} findings &rarr;</span>
                    </div>
                  </Link>
                );
              })}
              {!loading && analyses.length === 0 && (
                <div className="rounded-xl border border-dashed border-slate-700 p-6 text-center text-xs text-slate-400">
                  No autopsies yet. Upload an ad in Creatives to run your first diagnostic.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
