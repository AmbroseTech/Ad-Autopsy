"use client";

import { useCallback, useState } from "react";
import { Swords } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { apiFetch, type Analysis, type Creative } from "@/lib/api";

interface ComparisonResult {
  creative_a: { id: string; title: string; overall_score: number; grade: string };
  creative_b: { id: string; title: string; overall_score: number; grade: string };
  predicted_leader: string;
  dimension_wins: { A: number; B: number };
  breakdown: Array<{
    dimension: string;
    label: string;
    score_a: number;
    score_b: number;
    delta: number;
    winner: string;
  }>;
  recommended_test: string;
  evidence_note: string;
}

export default function CreativeBattlePage() {
  const [workspaceId, setWorkspaceId] = useState("");
  const [analyses, setAnalyses] = useState<Analysis[]>([]);
  const [creatives, setCreatives] = useState<Map<string, Creative>>(new Map());
  const [aId, setAId] = useState("");
  const [bId, setBId] = useState("");
  const [result, setResult] = useState<ComparisonResult | null>(null);

  const load = useCallback(async (wsId: string) => {
    setWorkspaceId(wsId);
    const [aList, cList] = await Promise.all([
      apiFetch<Analysis[]>(`/analyses?workspace_id=${wsId}`),
      apiFetch<Creative[]>(`/creatives?workspace_id=${wsId}`),
    ]);
    const completed = aList.filter((a) => a.status === "completed");
    setAnalyses(completed);
    setCreatives(new Map(cList.map((c) => [c.id, c])));
    if (completed.length >= 2) {
      setAId(completed[0].id);
      setBId(completed[1].id);
    }
  }, []);

  const runBattle = async () => {
    if (!workspaceId || !aId || !bId) return;
    const res = await apiFetch<ComparisonResult>("/comparisons", {
      method: "POST",
      body: JSON.stringify({
        workspace_id: workspaceId,
        analysis_a_id: aId,
        analysis_b_id: bId,
      }),
    });
    setResult(res);
  };

  return (
    <AppShell onWorkspaceReady={load}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-white">Creative Battle</h1>
          <p className="mt-1 text-sm text-slate-400">
            Head-to-head evidence comparison across all 10 Ad Health dimensions.
          </p>
        </div>

        <div className="grid gap-4 rounded-2xl border border-slate-800 bg-[#111827] p-6 md:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">Creative A</label>
            <select
              value={aId}
              onChange={(e) => setAId(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
            >
              {analyses.map((a) => (
                <option key={a.id} value={a.id}>
                  {creatives.get(a.creative_id)?.title || a.id} ({a.overall_score})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">Creative B</label>
            <select
              value={bId}
              onChange={(e) => setBId(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
            >
              {analyses.map((a) => (
                <option key={a.id} value={a.id}>
                  {creatives.get(a.creative_id)?.title || a.id} ({a.overall_score})
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end">
            <button
              onClick={runBattle}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
            >
              <Swords className="h-4 w-4" />
              Compare Creatives
            </button>
          </div>
        </div>

        {result && (
          <div className="space-y-5 rounded-2xl border border-slate-800 bg-[#111827] p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <div className="text-xs uppercase text-indigo-400">Predicted Diagnostic Leader</div>
                <div className="mt-1 text-xl font-bold text-white">
                  {result.predicted_leader === "A"
                    ? result.creative_a.title
                    : result.predicted_leader === "B"
                    ? result.creative_b.title
                    : "Statistical Tie"}
                </div>
              </div>
              <div className="flex gap-4 text-sm">
                <div className="rounded-lg bg-slate-900 px-4 py-2">
                  A: <span className="font-bold text-emerald-400">{result.creative_a.overall_score}</span> ({result.dimension_wins.A} wins)
                </div>
                <div className="rounded-lg bg-slate-900 px-4 py-2">
                  B: <span className="font-bold text-sky-400">{result.creative_b.overall_score}</span> ({result.dimension_wins.B} wins)
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 text-slate-400">
                  <tr>
                    <th className="py-2.5">Dimension</th>
                    <th className="py-2.5">Creative A</th>
                    <th className="py-2.5">Creative B</th>
                    <th className="py-2.5">Delta</th>
                    <th className="py-2.5">Edge</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {result.breakdown.map((row) => (
                    <tr key={row.dimension}>
                      <td className="py-2.5 font-medium text-slate-200">{row.label}</td>
                      <td className="py-2.5 text-slate-300">{row.score_a}</td>
                      <td className="py-2.5 text-slate-300">{row.score_b}</td>
                      <td className="py-2.5 font-mono text-slate-400">
                        {row.delta > 0 ? `+${row.delta}` : row.delta}
                      </td>
                      <td className="py-2.5">
                        <span className="rounded bg-indigo-500/15 px-2 py-0.5 font-semibold text-indigo-300">
                          {row.winner}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="rounded-xl bg-indigo-950/30 p-4 text-xs text-indigo-200 ring-1 ring-indigo-500/20">
              <strong>Recommended Experiment:</strong> {result.recommended_test}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
