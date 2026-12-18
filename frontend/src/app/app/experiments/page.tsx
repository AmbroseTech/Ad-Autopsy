"use client";

import { useCallback, useState } from "react";
import { FlaskConical, Trophy } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { apiFetch } from "@/lib/api";

interface Variant {
  id: string;
  name: string;
  headline?: string | null;
  impressions: number;
  clicks: number;
  conversions: number;
  spend: number;
}

interface Experiment {
  id: string;
  name: string;
  hypothesis: string;
  primary_metric: string;
  status: string;
  winner_variant_id?: string | null;
  statistical_note?: string | null;
  variants: Variant[];
}

export default function ExperimentsPage() {
  const [workspaceId, setWorkspaceId] = useState("");
  const [experiments, setExperiments] = useState<Experiment[]>([]);
  const [name, setName] = useState("");
  const [hypothesis, setHypothesis] = useState("");

  const load = useCallback(async (wsId: string) => {
    setWorkspaceId(wsId);
    const list = await apiFetch<Experiment[]>(`/experiments?workspace_id=${wsId}`);
    setExperiments(list);
  }, []);

  const createExperiment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspaceId) return;
    await apiFetch("/experiments", {
      method: "POST",
      body: JSON.stringify({
        workspace_id: workspaceId,
        name,
        hypothesis,
        primary_metric: "ctr",
      }),
    });
    setName("");
    setHypothesis("");
    await load(workspaceId);
  };

  return (
    <AppShell onWorkspaceReady={load}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-white">A/B Testing &amp; Experiment Lab</h1>
          <p className="mt-1 text-sm text-slate-400">
            Structure creative split tests with hypotheses and two-proportion z-test significance checks.
          </p>
        </div>

        <form onSubmit={createExperiment} className="rounded-2xl border border-slate-800 bg-[#111827] p-6 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <FlaskConical className="h-4 w-4 text-indigo-400" />
            Create New Experiment
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <input
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Experiment Name (e.g. Benefit Hook vs Question Hook)"
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
            />
            <input
              required
              minLength={5}
              value={hypothesis}
              onChange={(e) => setHypothesis(e.target.value)}
              placeholder="Testable Hypothesis"
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            Launch Experiment
          </button>
        </form>

        <div className="space-y-4">
          {experiments.map((exp) => (
            <div key={exp.id} className="rounded-2xl border border-slate-800 bg-[#111827] p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-white">{exp.name}</h2>
                <span className="rounded-md bg-indigo-500/15 px-2.5 py-0.5 text-xs font-semibold uppercase text-indigo-300">
                  {exp.status}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-slate-400">{exp.hypothesis}</p>

              {exp.statistical_note && (
                <div className="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-950/20 px-3.5 py-2 text-xs text-emerald-200">
                  {exp.statistical_note}
                </div>
              )}

              <div className="mt-4 grid gap-3 md:grid-cols-2">
                {exp.variants.map((v) => {
                  const ctr = v.impressions ? ((v.clicks / v.impressions) * 100).toFixed(2) : "0.00";
                  const isWinner = exp.winner_variant_id === v.id;
                  return (
                    <div
                      key={v.id}
                      className={`rounded-xl border p-4 ${
                        isWinner
                          ? "border-emerald-500/50 bg-emerald-950/20"
                          : "border-slate-800 bg-slate-900/60"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-white">{v.name}</span>
                        {isWinner && (
                          <span className="inline-flex items-center gap-1 rounded bg-emerald-500/20 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                            <Trophy className="h-3 w-3" /> Winner
                          </span>
                        )}
                      </div>
                      <div className="mt-2 grid grid-cols-3 gap-2 text-xs text-slate-300">
                        <div>Impr: {v.impressions.toLocaleString()}</div>
                        <div>Clicks: {v.clicks.toLocaleString()}</div>
                        <div className="font-semibold text-indigo-300">CTR: {ctr}%</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
