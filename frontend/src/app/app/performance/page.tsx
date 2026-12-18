"use client";

import { useCallback, useState } from "react";
import { Upload } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { apiFetch } from "@/lib/api";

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
  cpm: number;
  cvr: number;
  roas: number;
}

interface PerfSummary {
  has_data: boolean;
  message?: string;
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

export default function PerformancePage() {
  const [workspaceId, setWorkspaceId] = useState("");
  const [records, setRecords] = useState<PerfRecord[]>([]);
  const [summary, setSummary] = useState<PerfSummary | null>(null);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);

  const load = useCallback(async (wsId: string) => {
    setWorkspaceId(wsId);
    const [recs, sum] = await Promise.all([
      apiFetch<PerfRecord[]>(`/performance/records?workspace_id=${wsId}`),
      apiFetch<PerfSummary>(`/performance/summary?workspace_id=${wsId}`),
    ]);
    setRecords(recs);
    setSummary(sum);
  }, []);

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspaceId || !csvFile) return;
    setError("");
    setUploading(true);
    try {
      const form = new FormData();
      form.append("workspace_id", workspaceId);
      form.append("source_name", csvFile.name);
      form.append("currency", "USD");
      form.append("file", csvFile);
      await apiFetch("/performance/imports", { method: "POST", body: form });
      await load(workspaceId);
      setCsvFile(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import failed.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <AppShell onWorkspaceReady={load}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-white">Performance Data Analytics</h1>
          <p className="mt-1 text-sm text-slate-400">
            Import real campaign CSVs to compute CTR, CPC, CPM, CVR, and ROAS — zero fabricated performance metrics.
          </p>
        </div>

        <form onSubmit={handleImport} className="rounded-2xl border border-slate-800 bg-[#111827] p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="text-xs text-slate-300">
              <strong>Upload Campaign CSV</strong> (columns: <code>creative_label, platform, date, impressions, clicks, conversions, spend, revenue</code>)
            </div>
            <div className="flex items-center gap-3">
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={(e) => setCsvFile(e.target.files?.[0] || null)}
                className="text-xs text-slate-300"
              />
              <button
                type="submit"
                disabled={!csvFile || uploading}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                <Upload className="h-3.5 w-3.5" />
                {uploading ? "Importing..." : "Import CSV"}
              </button>
            </div>
          </div>
          {error && <div className="mt-3 text-xs text-rose-300">{error}</div>}
        </form>

        {summary?.has_data && summary.totals && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[
              { label: "Total Spend", val: `$${summary.totals.spend.toLocaleString()}` },
              { label: "Total Revenue", val: `$${summary.totals.revenue.toLocaleString()}` },
              { label: "Blended CTR", val: `${summary.totals.ctr}%` },
              { label: "Blended CPC", val: `$${summary.totals.cpc}` },
              { label: "Blended ROAS", val: `${summary.totals.roas}x` },
            ].map((kpi) => (
              <div key={kpi.label} className="rounded-xl border border-slate-800 bg-[#111827] p-4">
                <div className="text-xs text-slate-400">{kpi.label}</div>
                <div className="mt-1 text-2xl font-bold text-white">{kpi.val}</div>
              </div>
            ))}
          </div>
        )}

        <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-[#111827] p-4">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 text-slate-400">
              <tr>
                <th className="py-2.5">Creative</th>
                <th className="py-2.5">Platform</th>
                <th className="py-2.5">Impressions</th>
                <th className="py-2.5">Clicks</th>
                <th className="py-2.5">CTR</th>
                <th className="py-2.5">CPC</th>
                <th className="py-2.5">Spend</th>
                <th className="py-2.5">ROAS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {records.map((r) => (
                <tr key={r.id}>
                  <td className="py-2.5 font-medium text-white">{r.creative_label}</td>
                  <td className="py-2.5 capitalize text-slate-400">{r.platform}</td>
                  <td className="py-2.5 text-slate-300">{r.impressions.toLocaleString()}</td>
                  <td className="py-2.5 text-slate-300">{r.clicks.toLocaleString()}</td>
                  <td className="py-2.5 text-emerald-400">{r.ctr}%</td>
                  <td className="py-2.5 text-slate-300">${r.cpc}</td>
                  <td className="py-2.5 text-slate-300">${r.spend}</td>
                  <td className="py-2.5 font-semibold text-indigo-300">{r.roas}x</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
