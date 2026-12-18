"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Microscope, ShieldCheck } from "lucide-react";
import { apiFetch, type FindingItem } from "@/lib/api";
import { FindingCard, GlassCard, ScoreBadge, ThemeToggle } from "@/components/ui";

interface SharedReportData {
  title: string;
  client_name?: string | null;
  agency_white_label: boolean;
  created_at: string;
  data: {
    brand_header: string;
    creative_title: string;
    platform: string;
    overall_score: number;
    grade: string;
    confidence: number;
    summary: string;
    data_notice: string;
    scores: Array<{ dimension: string; label: string; score: number; rationale: string }>;
    findings: FindingItem[];
  };
}

export default function SharedReportPage() {
  const params = useParams<{ token: string }>();
  const [report, setReport] = useState<SharedReportData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!params?.token) return;
    apiFetch<SharedReportData>(`/public/reports/${params.token}`)
      .then(setReport)
      .catch((e) => setError(e instanceof Error ? e.message : "Report unavailable."));
  }, [params?.token]);

  if (error) {
    return (
      <div className="adautopsy-canvas flex min-h-screen items-center justify-center p-6">
        <GlassCard className="max-w-md p-6 text-center">
          <h1 className="text-base font-semibold text-[var(--text-primary)]">Report Unavailable</h1>
          <p className="mt-2 text-xs text-[var(--text-secondary)]">{error}</p>
        </GlassCard>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="adautopsy-canvas flex min-h-screen items-center justify-center p-6 text-xs text-[var(--text-secondary)]">
        Loading client creative report...
      </div>
    );
  }

  return (
    <div className="adautopsy-canvas min-h-screen text-[var(--text-primary)]">
      <header className="glass-navbar sticky top-0 z-30">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--accent-border)] bg-[var(--accent-bg)] text-[var(--accent-bright)]">
              <Microscope className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-semibold">{report.data.brand_header}</div>
              {report.client_name && (
                <div className="text-[11px] text-[var(--text-muted)]">
                  Prepared for {report.client_name}
                </div>
              )}
            </div>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        <GlassCard className="p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="text-xs font-medium text-[var(--accent-bright)]">
                Executive Creative Autopsy &bull; {report.data.platform.toUpperCase()}
              </div>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight">{report.title}</h1>
              <p className="mt-2 max-w-2xl text-xs leading-relaxed text-[var(--text-secondary)]">
                {report.data.summary}
              </p>
            </div>
            <ScoreBadge score={report.data.overall_score} grade={report.data.grade} size="lg" />
          </div>

          <div className="mt-5 flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3.5 py-2.5 text-[11px] text-[var(--text-secondary)]">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--success)]" />
            <span>{report.data.data_notice}</span>
          </div>
        </GlassCard>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {report.data.scores.map((s) => (
            <GlassCard key={s.dimension} solid className="p-4">
              <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                <span className="truncate">{s.label}</span>
                <span className="font-semibold text-[var(--text-primary)] tabular-nums">
                  {Math.round(s.score)}
                </span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--bg-secondary)]">
                <div
                  className="h-full rounded-full bg-[var(--accent)]"
                  style={{ width: `${s.score}%` }}
                />
              </div>
            </GlassCard>
          ))}
        </div>

        <div className="space-y-3">
          <h2 className="text-base font-semibold">Evidence-Backed Findings</h2>
          {report.data.findings.map((f, idx) => (
            <FindingCard key={f.id || idx} finding={f} />
          ))}
        </div>
      </main>
    </div>
  );
}
