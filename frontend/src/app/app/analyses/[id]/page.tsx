"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import {
  ArrowLeft,
  Bookmark,
  Check,
  Clock,
  FileText,
  FlaskConical,
  ShieldCheck,
  Sparkles,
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
  FindingCard,
  GlassCard,
  GlassTabBar,
  PrimaryButton,
  ScoreBadge,
  SecondaryButton,
  StatusIndicator,
} from "@/components/ui";
import { VideoTimelinePlayer } from "@/components/ui/VideoTimelinePlayer";
import {
  apiFetch,
  type Analysis,
  type Creative,
  type ReportItem,
  type Variation,
} from "@/lib/api";

export default function AnalysisWorkspacePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [creative, setCreative] = useState<Creative | null>(null);
  const [variations, setVariations] = useState<Variation[]>([]);
  const [activeTab, setActiveTab] = useState("findings");
  const [seekSec, setSeekSec] = useState<number | null>(null);
  const [generatingVars, setGeneratingVars] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [promotedVarId, setPromotedVarId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const loadAnalysis = useCallback(async () => {
    if (!params?.id) return;
    const a = await apiFetch<Analysis>(`/analyses/${params.id}`);
    setAnalysis(a);
    const [c, vList] = await Promise.all([
      apiFetch<Creative>(`/creatives/${a.creative_id}`),
      apiFetch<Variation[]>(`/creatives/${a.creative_id}/variations`).catch(() => []),
    ]);
    setCreative(c);
    setVariations(vList);
  }, [params?.id]);

  const handleGenerateVariations = async () => {
    if (!creative) return;
    setGeneratingVars(true);
    try {
      const created = await apiFetch<Variation[]>(`/creatives/${creative.id}/variations`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      setVariations(created);
      setActiveTab("studio");
      setToast("Generated 5 new angle variations ready for A/B testing.");
    } finally {
      setGeneratingVars(false);
    }
  };

  const handleToggleSave = async (v: Variation) => {
    const updated = await apiFetch<Variation>(
      `/variations/${v.id}/save?saved=${!v.is_saved}`,
      { method: "PATCH" }
    );
    setVariations((prev) => prev.map((x) => (x.id === v.id ? updated : x)));
  };

  const handlePromoteToExperiment = async (v: Variation) => {
    setPromotedVarId(v.id);
    try {
      await apiFetch(`/variations/${v.id}/promote-experiment`, { method: "POST" });
      setVariations((prev) => prev.map((x) => (x.id === v.id ? { ...x, is_saved: true } : x)));
      setToast("Saved as a Control vs Challenger A/B Experiment! Opening Experiment Lab...");
      setTimeout(() => router.push("/app/experiments"), 900);
    } finally {
      setPromotedVarId(null);
    }
  };

  const handleExportAgencyReport = async () => {
    if (!analysis || !creative) return;
    setExportingPdf(true);
    try {
      const report = await apiFetch<ReportItem>("/reports", {
        method: "POST",
        body: JSON.stringify({
          workspace_id: analysis.workspace_id,
          analysis_id: analysis.id,
          title: `Creative Autopsy — ${creative.title}`,
          report_type: "agency_client",
          agency_white_label: true,
        }),
      });
      setToast(`Branded report "${report.title}" generated. Redirecting to Agency Reports...`);
      setTimeout(() => router.push("/app/reports"), 900);
    } finally {
      setExportingPdf(false);
    }
  };

  const isVideo = creative?.creative_type === "video";
  const scoreChartData =
    analysis?.scores.map((s) => ({
      name: s.label.replace(" & ", " ").split(" ").slice(0, 2).join(" "),
      score: Math.round(s.score),
    })) || [];

  const tabs = [
    { id: "findings", label: "Findings & Evidence", count: analysis?.findings.length || 0 },
    ...(isVideo ? [{ id: "timeline", label: "Video Timestamps", count: analysis?.timeline_events.length || 0 }] : []),
    { id: "scores", label: "10-Dim Breakdown", count: analysis?.scores.length || 0 },
    { id: "studio", label: "AI Replacements (5)", count: variations.length },
  ];

  return (
    <AppShell onWorkspaceReady={loadAnalysis}>
      {!analysis || !creative ? (
        <div className="py-16 text-center text-xs text-[var(--text-secondary)]">
          Loading creative autopsy workspace...
        </div>
      ) : (
        <div className="space-y-6">
          {/* Top Breadcrumb & Actions */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Link
                href="/app/creatives"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] text-[var(--text-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                aria-label="Back to library"
              >
                <ArrowLeft className="h-4 w-4" />
              </Link>
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                  <span className="uppercase">{creative.platform}</span>
                  <span>&bull;</span>
                  <span className="capitalize">{creative.creative_type}</span>
                  {isVideo && <StatusIndicator status="info" label="Timestamped Video Autopsy" />}
                </div>
                <h1 className="mt-0.5 text-xl font-semibold tracking-tight text-[var(--text-primary)]">
                  {creative.title}
                </h1>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <ScoreBadge score={analysis.overall_score} grade={analysis.grade} size="lg" />
              <SecondaryButton onClick={handleExportAgencyReport} disabled={exportingPdf}>
                <FileText className="h-4 w-4" />
                {exportingPdf ? "Generating..." : "Export Agency PDF"}
              </SecondaryButton>
              <PrimaryButton onClick={handleGenerateVariations} loading={generatingVars}>
                <Sparkles className="h-4 w-4" />
                Generate 5 Replacements
              </PrimaryButton>
            </div>
          </div>

          {toast && (
            <div className="rounded-xl border border-[var(--accent-border)] bg-[var(--accent-bg)] px-4 py-3 text-xs font-medium text-[var(--accent-bright)]">
              {toast}
            </div>
          )}

          {/* Two-Column Flagship Workspace: Left Creative Preview + Right Diagnostic Summary */}
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Prominent Creative Preview */}
            <div className="space-y-4 lg:col-span-5">
              {isVideo ? (
                <VideoTimelinePlayer
                  videoUrl={creative.file_url}
                  durationFallback={Number(creative.media_metadata?.duration_seconds) || 18}
                  events={analysis.timeline_events}
                  seekToSec={seekSec}
                />
              ) : (
                <GlassCard className="overflow-hidden">
                  {creative.file_url || creative.thumbnail_url ? (
                    <div className="border-b border-[var(--border-subtle)] bg-[#070A10]">
                      <img
                        src={creative.file_url || creative.thumbnail_url || ""}
                        alt={creative.title}
                        className="mx-auto max-h-[380px] w-full object-contain"
                      />
                    </div>
                  ) : null}
                  <div className="space-y-3 p-5 text-xs">
                    <div>
                      <div className="text-[11px] font-medium text-[var(--text-muted)]">Headline</div>
                      <p className="mt-1 text-sm font-semibold text-[var(--text-primary)]">
                        {creative.headline || "—"}
                      </p>
                    </div>
                    <div>
                      <div className="text-[11px] font-medium text-[var(--text-muted)]">
                        Primary Copy
                      </div>
                      <p className="mt-1 leading-relaxed text-[var(--text-secondary)]">
                        {creative.primary_text || "—"}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
                      <span className="text-[var(--text-muted)]">
                        CTA:{" "}
                        <strong className="text-[var(--text-primary)]">
                          {creative.cta_text || "None"}
                        </strong>
                      </span>
                      {creative.target_audience && (
                        <span className="text-[var(--text-muted)]">
                          Audience: {creative.target_audience}
                        </span>
                      )}
                    </div>
                  </div>
                </GlassCard>
              )}

              {/* Data Integrity Notice */}
              <GlassCard solid className="flex items-start gap-2.5 p-4 text-[11px] text-[var(--text-secondary)]">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--success)]" />
                <span>{analysis.data_notice}</span>
              </GlassCard>
            </div>

            {/* Right Tabbed Diagnostic Panel */}
            <div className="space-y-5 lg:col-span-7">
              <GlassCard className="p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-medium text-[var(--text-secondary)]">
                    Executive Summary
                  </div>
                  <span className="text-xs text-[var(--text-muted)] tabular-nums">
                    Confidence: {Math.round((analysis.confidence || 0.85) * 100)}%
                  </span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-[var(--text-primary)]">
                  {analysis.summary}
                </p>
              </GlassCard>

              <GlassTabBar
                tabs={tabs}
                activeId={activeTab}
                onChange={setActiveTab}
                variant="pill"
              />

              {activeTab === "findings" && (
                <div className="space-y-3">
                  {analysis.findings.map((f) => (
                    <FindingCard
                      key={f.id}
                      finding={f}
                      onJumpTimestamp={
                        isVideo
                          ? (sec) => {
                              setSeekSec(sec);
                            }
                          : undefined
                      }
                    />
                  ))}
                </div>
              )}

              {activeTab === "timeline" && isVideo && (
                <GlassCard className="p-5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                    <Clock className="h-4 w-4 text-[var(--accent-bright)]" />
                    <span>Weak Moments &amp; Pacing Timeline</span>
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    Click any moment to scrub the video player on the left directly to that second.
                  </p>
                  <div className="mt-4 space-y-2.5">
                    {analysis.timeline_events.map((ev, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setSeekSec(ev.start_sec ?? ev.timestamp)}
                        className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3.5 text-left transition hover:border-[var(--accent-border)]"
                      >
                        <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-primary)]">
                          <span>{ev.label}</span>
                          <span className="font-mono text-[var(--accent-bright)] tabular-nums">
                            Jump to {(ev.start_sec ?? ev.timestamp).toFixed(1)}s
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[var(--text-secondary)]">{ev.note}</p>
                        {ev.recommendation && (
                          <p className="mt-1.5 text-xs font-medium text-[var(--accent-bright)]">
                            Recommended fix: {ev.recommendation}
                          </p>
                        )}
                      </button>
                    ))}
                  </div>
                </GlassCard>
              )}

              {activeTab === "scores" && (
                <GlassCard className="p-5">
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                    10-Dimension Breakdown
                  </h3>
                  <div className="mt-4 h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={scoreChartData} margin={{ top: 8, right: 8, left: -20, bottom: 24 }}>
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
                        <YAxis domain={[0, 100]} tick={{ fill: "var(--text-muted)", fontSize: 11 }} axisLine={false} tickLine={false} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "var(--bg-card-solid)",
                            border: "1px solid var(--border-subtle)",
                            borderRadius: "12px",
                            fontSize: "12px",
                          }}
                        />
                        <Bar dataKey="score" fill="var(--accent)" radius={[6, 6, 0, 0]} maxBarSize={28} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                    {analysis.scores.map((s) => (
                      <div
                        key={s.id}
                        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3"
                      >
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span className="text-[var(--text-primary)]">{s.label}</span>
                          <span className="text-[var(--accent-bright)] tabular-nums">
                            {Math.round(s.score)}/100
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                          {s.rationale}
                        </p>
                      </div>
                    ))}
                  </div>
                </GlassCard>
              )}

              {activeTab === "studio" && (
                <div className="space-y-3">
                  {variations.length === 0 ? (
                    <GlassCard className="p-6 text-center">
                      <p className="text-sm font-medium text-[var(--text-primary)]">
                        Turn diagnosis into 5 replacement ads
                      </p>
                      <p className="mt-1 text-xs text-[var(--text-secondary)]">
                        Generate 5 distinct angles with clear difference explanations and 1-click
                        A/B experiment promotion.
                      </p>
                      <PrimaryButton
                        onClick={handleGenerateVariations}
                        loading={generatingVars}
                        className="mt-4"
                      >
                        <Sparkles className="h-4 w-4" />
                        Generate 5 Alternatives
                      </PrimaryButton>
                    </GlassCard>
                  ) : (
                    variations.map((v) => (
                      <GlassCard key={v.id} solid className="p-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="rounded-lg border border-[var(--accent-border)] bg-[var(--accent-bg)] px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--accent-bright)]">
                            {v.angle.replace("_", " ")}
                          </span>
                          <div className="flex items-center gap-2">
                            <SecondaryButton
                              onClick={() => handleToggleSave(v)}
                              className="h-8 px-3 text-xs"
                            >
                              {v.is_saved ? <Check className="h-3.5 w-3.5 text-[var(--success)]" /> : <Bookmark className="h-3.5 w-3.5" />}
                              {v.is_saved ? "Saved" : "Save"}
                            </SecondaryButton>
                            <PrimaryButton
                              onClick={() => handlePromoteToExperiment(v)}
                              loading={promotedVarId === v.id}
                              className="h-8 px-3 text-xs"
                            >
                              <FlaskConical className="h-3.5 w-3.5" />
                              Save as A/B Experiment
                            </PrimaryButton>
                          </div>
                        </div>
                        <h4 className="mt-3 text-sm font-semibold text-[var(--text-primary)]">
                          {v.headline}
                        </h4>
                        <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                          {v.primary_text}
                        </p>
                        <div className="mt-3 grid gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3 text-[11px] sm:grid-cols-2">
                          <div>
                            <span className="font-semibold text-[var(--text-primary)]">
                              How it differs:{" "}
                            </span>
                            <span className="text-[var(--text-secondary)]">
                              {v.difference_explanation}
                            </span>
                          </div>
                          <div>
                            <span className="font-semibold text-[var(--text-primary)]">
                              CTA &amp; Test Hypothesis:{" "}
                            </span>
                            <span className="text-[var(--accent-bright)]">{v.cta_text}</span>{" "}
                            <span className="text-[var(--text-secondary)]">&mdash; {v.hypothesis}</span>
                          </div>
                        </div>
                      </GlassCard>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
