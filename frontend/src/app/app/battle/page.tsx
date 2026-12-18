"use client";

import { useCallback, useState } from "react";
import { CheckCircle2, ShieldCheck, Swords, Trophy } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { GlassCard, PrimaryButton, ScoreBadge } from "@/components/ui";
import { apiFetch, type Analysis, type Creative } from "@/lib/api";

interface BattleResult {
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
  const [creatives, setCreatives] = useState<Creative[]>([]);
  const [leftId, setLeftId] = useState("");
  const [rightId, setRightId] = useState("");
  const [result, setResult] = useState<BattleResult | null>(null);
  const [running, setRunning] = useState(false);

  const loadData = useCallback(async (wsId: string) => {
    setWorkspaceId(wsId);
    const [aList, cList] = await Promise.all([
      apiFetch<Analysis[]>(`/analyses?workspace_id=${wsId}`),
      apiFetch<Creative[]>(`/creatives?workspace_id=${wsId}`),
    ]);
    const completed = aList.filter((a) => a.status === "completed");
    setAnalyses(completed);
    setCreatives(cList);
    if (completed.length >= 2) {
      setLeftId(completed[0].id);
      setRightId(completed[1].id);
      // Auto-run initial comparison so page immediately shows rich evidence
      const initial = await apiFetch<BattleResult>("/comparisons", {
        method: "POST",
        body: JSON.stringify({
          workspace_id: wsId,
          analysis_a_id: completed[0].id,
          analysis_b_id: completed[1].id,
        }),
      }).catch(() => null);
      if (initial) setResult(initial);
    }
  }, []);

  const creativeMap = new Map(creatives.map((c) => [c.id, c]));

  const runBattle = async () => {
    if (!workspaceId || !leftId || !rightId || leftId === rightId) return;
    setRunning(true);
    try {
      const res = await apiFetch<BattleResult>("/comparisons", {
        method: "POST",
        body: JSON.stringify({
          workspace_id: workspaceId,
          analysis_a_id: leftId,
          analysis_b_id: rightId,
        }),
      });
      setResult(res);
    } finally {
      setRunning(false);
    }
  };

  return (
    <AppShell onWorkspaceReady={loadData}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
            Creative Battle
          </h1>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Put two ads head-to-head across all 10 diagnostic dimensions, compare strengths, and
            identify exactly what to test next.
          </p>
        </div>

        <GlassCard className="p-5">
          <div className="grid gap-4 md:grid-cols-11 md:items-end">
            <div className="md:col-span-4">
              <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                Creative A (Control)
              </label>
              <select
                value={leftId}
                onChange={(e) => setLeftId(e.target.value)}
                className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              >
                {analyses.map((a) => (
                  <option key={a.id} value={a.id}>
                    {creativeMap.get(a.creative_id)?.title || a.id} ({Math.round(a.overall_score || 0)})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-center md:col-span-1">
              <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--accent-border)] bg-[var(--accent-bg)] text-xs font-bold text-[var(--accent-bright)]">
                VS
              </span>
            </div>

            <div className="md:col-span-4">
              <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                Creative B (Challenger)
              </label>
              <select
                value={rightId}
                onChange={(e) => setRightId(e.target.value)}
                className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              >
                {analyses.map((a) => (
                  <option key={a.id} value={a.id}>
                    {creativeMap.get(a.creative_id)?.title || a.id} ({Math.round(a.overall_score || 0)})
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <PrimaryButton
                onClick={runBattle}
                loading={running}
                disabled={!leftId || !rightId || leftId === rightId}
                className="w-full"
              >
                <Swords className="h-4 w-4" />
                Compare
              </PrimaryButton>
            </div>
          </div>
        </GlassCard>

        {result && (
          <div className="space-y-5">
            <div className="grid gap-4 md:grid-cols-2">
              <GlassCard
                className={`p-5 ${
                  result.predicted_leader === "A"
                    ? "border-[var(--accent-border)] ring-1 ring-[var(--accent-border)]"
                    : ""
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[var(--text-muted)]">
                    Creative A &bull; {result.dimension_wins.A} dimension wins
                  </span>
                  {result.predicted_leader === "A" && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--success-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--success)]">
                      <Trophy className="h-3 w-3" /> Predicted Leader
                    </span>
                  )}
                </div>
                <h3 className="mt-2 text-base font-semibold text-[var(--text-primary)]">
                  {result.creative_a.title}
                </h3>
                <div className="mt-3">
                  <ScoreBadge
                    score={result.creative_a.overall_score}
                    grade={result.creative_a.grade}
                    size="lg"
                  />
                </div>
              </GlassCard>

              <GlassCard
                className={`p-5 ${
                  result.predicted_leader === "B"
                    ? "border-[var(--accent-border)] ring-1 ring-[var(--accent-border)]"
                    : ""
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[var(--text-muted)]">
                    Creative B &bull; {result.dimension_wins.B} dimension wins
                  </span>
                  {result.predicted_leader === "B" && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--success-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--success)]">
                      <Trophy className="h-3 w-3" /> Predicted Leader
                    </span>
                  )}
                </div>
                <h3 className="mt-2 text-base font-semibold text-[var(--text-primary)]">
                  {result.creative_b.title}
                </h3>
                <div className="mt-3">
                  <ScoreBadge
                    score={result.creative_b.overall_score}
                    grade={result.creative_b.grade}
                    size="lg"
                  />
                </div>
              </GlassCard>
            </div>

            <GlassCard className="p-5">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Dimension-by-Dimension Evidence Breakdown
              </h3>
              <div className="mt-4 space-y-2.5">
                {result.breakdown.map((row) => (
                  <div
                    key={row.dimension}
                    className="grid items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-4 py-3 text-xs sm:grid-cols-12"
                  >
                    <div className="font-medium text-[var(--text-primary)] sm:col-span-4">
                      {row.label}
                    </div>
                    <div className="flex items-center justify-between sm:col-span-3">
                      <span className="text-[var(--text-muted)]">Creative A</span>
                      <span className="font-semibold tabular-nums">{Math.round(row.score_a)}</span>
                    </div>
                    <div className="flex items-center justify-between sm:col-span-3">
                      <span className="text-[var(--text-muted)]">Creative B</span>
                      <span className="font-semibold tabular-nums">{Math.round(row.score_b)}</span>
                    </div>
                    <div className="text-right font-semibold tabular-nums sm:col-span-2">
                      <span
                        className={
                          row.winner === "A"
                            ? "text-[var(--success)]"
                            : row.winner === "B"
                              ? "text-[var(--accent-bright)]"
                              : "text-[var(--text-muted)]"
                        }
                      >
                        {row.winner === "tie"
                          ? "Tie"
                          : `${row.winner} +${Math.abs(Math.round(row.delta))}`}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </GlassCard>

            <GlassCard className="p-5">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-bright)]" />
                <div>
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                    What to Test Next
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {result.recommended_test}
                  </p>
                </div>
              </div>
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3.5 py-2.5 text-[11px] text-[var(--text-muted)]">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--success)]" />
                <span>{result.evidence_note}</span>
              </div>
            </GlassCard>
          </div>
        )}
      </div>
    </AppShell>
  );
}
