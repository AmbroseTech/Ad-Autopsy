"use client";

import { useCallback, useState } from "react";
import { FlaskConical, Plus, Trophy } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import {
  EmptyState,
  GlassCard,
  Modal,
  PrimaryButton,
  SecondaryButton,
  StatusIndicator,
} from "@/components/ui";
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
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [hypothesis, setHypothesis] = useState("");
  const [metric, setMetric] = useState("ctr");
  const [creating, setCreating] = useState(false);

  const loadData = useCallback(async (wsId: string) => {
    setWorkspaceId(wsId);
    const list = await apiFetch<Experiment[]>(`/experiments?workspace_id=${wsId}`);
    setExperiments(list);
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspaceId) return;
    setCreating(true);
    try {
      await apiFetch("/experiments", {
        method: "POST",
        body: JSON.stringify({
          workspace_id: workspaceId,
          name,
          hypothesis,
          primary_metric: metric,
        }),
      });
      setOpen(false);
      setName("");
      setHypothesis("");
      await loadData(workspaceId);
    } finally {
      setCreating(false);
    }
  };

  return (
    <AppShell onWorkspaceReady={loadData}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              A/B Experiment Lab
            </h1>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Promote AI replacement headlines directly into controlled split tests and verify
              statistical significance with two-proportion z-tests.
            </p>
          </div>
          <PrimaryButton onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" />
            New Experiment
          </PrimaryButton>
        </div>

        {experiments.length === 0 ? (
          <EmptyState
            title="No A/B experiments yet"
            description="Create a new experiment or promote any AI Improvement Studio variation in 1 click from an Autopsy Report."
            action={<PrimaryButton onClick={() => setOpen(true)}>Create Experiment</PrimaryButton>}
          />
        ) : (
          <div className="space-y-4">
            {experiments.map((exp) => (
              <GlassCard key={exp.id} className="p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <FlaskConical className="h-4 w-4 text-[var(--accent-bright)]" />
                      <h2 className="text-base font-semibold text-[var(--text-primary)]">
                        {exp.name}
                      </h2>
                    </div>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">{exp.hypothesis}</p>
                  </div>
                  <StatusIndicator
                    status={exp.status === "completed" ? "success" : "info"}
                    label={`${exp.status} • ${exp.primary_metric.toUpperCase()}`}
                  />
                </div>

                {exp.statistical_note && (
                  <div className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-4 py-2.5 text-xs text-[var(--text-secondary)]">
                    {exp.statistical_note}
                  </div>
                )}

                {exp.variants.length > 0 && (
                  <div className="mt-4 grid gap-3 md:grid-cols-2">
                    {exp.variants.map((v) => {
                      const isWinner = exp.winner_variant_id === v.id;
                      const ctr = v.impressions ? ((v.clicks / v.impressions) * 100).toFixed(2) : "—";
                      return (
                        <div
                          key={v.id}
                          className={`rounded-xl border p-4 text-xs ${
                            isWinner
                              ? "border-[var(--success)]/40 bg-[var(--success-bg)]"
                              : "border-[var(--border-subtle)] bg-[var(--bg-secondary)]"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[var(--text-primary)]">
                              {v.name}
                            </span>
                            {isWinner && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--success)]">
                                <Trophy className="h-3.5 w-3.5" /> Winner
                              </span>
                            )}
                          </div>
                          {v.headline && (
                            <p className="mt-1.5 text-[var(--text-secondary)]">&ldquo;{v.headline}&rdquo;</p>
                          )}
                          <div className="mt-3 flex flex-wrap gap-4 text-[11px] text-[var(--text-muted)] tabular-nums">
                            <span>Imp: {v.impressions.toLocaleString()}</span>
                            <span>Clicks: {v.clicks.toLocaleString()}</span>
                            <span>CTR: {ctr === "—" ? "—" : `${ctr}%`}</span>
                            <span>Conv: {v.conversions}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </GlassCard>
            ))}
          </div>
        )}

        <Modal
          open={open}
          onClose={() => setOpen(false)}
          title="Create A/B Experiment"
          description="Define a clear hypothesis and primary metric to validate creative changes."
        >
          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                Experiment Name
              </label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Quantified Proof Hook vs Benefit Hook"
                className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                Hypothesis
              </label>
              <textarea
                required
                rows={3}
                value={hypothesis}
                onChange={(e) => setHypothesis(e.target.value)}
                placeholder="Leading with a quantified customer proof point will lift CTR by >20%."
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] p-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                Primary Metric
              </label>
              <select
                value={metric}
                onChange={(e) => setMetric(e.target.value)}
                className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              >
                <option value="ctr">Click-Through Rate (CTR)</option>
                <option value="cvr">Conversion Rate (CVR)</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <SecondaryButton type="button" onClick={() => setOpen(false)}>
                Cancel
              </SecondaryButton>
              <PrimaryButton type="submit" loading={creating}>
                Create Experiment
              </PrimaryButton>
            </div>
          </form>
        </Modal>
      </div>
    </AppShell>
  );
}
