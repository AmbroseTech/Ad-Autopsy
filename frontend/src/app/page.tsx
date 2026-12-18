"use client";

import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Clock,
  FileText,
  FlaskConical,
  Microscope,
  ShieldCheck,
  Sparkles,
  Swords,
} from "lucide-react";
import { GlassCard, ScoreBadge, ThemeToggle } from "@/components/ui";

const DIFFERENTIATORS = [
  {
    icon: Clock,
    title: "Video Autopsy with Timestamps",
    description:
      "Scrub directly to weak moments (0:00–0:03 hook drop, mid-roll pacing gaps, weak end cards) with evidence-backed fixes.",
  },
  {
    icon: Swords,
    title: "Creative Battle",
    description:
      "Pit two ads head-to-head across all 10 diagnostic dimensions, compare strengths, and identify exactly what to test next.",
  },
  {
    icon: FileText,
    title: "Agency-Ready Branded Reports",
    description:
      "Upload a client ad and export a white-label executive PDF or revocable client share link in seconds.",
  },
  {
    icon: Sparkles,
    title: "From Diagnosis to Replacement",
    description:
      "Generate 5 distinct copy alternatives with clear angle explanations and promote any winner into an A/B experiment in 1 click.",
  },
  {
    icon: BarChart3,
    title: "Learn from Real Campaign Results",
    description:
      "Connect your Ad Health Scores to real imported CSV performance data to see which creative traits lift CTR and ROAS.",
  },
  {
    icon: ShieldCheck,
    title: "Zero Fabricated Metrics",
    description:
      "Every finding separates directly observed evidence from optimization hypotheses with explicit confidence scores.",
  },
];

const DIMENSIONS = [
  { label: "Hook Strength", score: 88 },
  { label: "Message Clarity", score: 84 },
  { label: "Value Proposition", score: 91 },
  { label: "Visual Hierarchy", score: 79 },
  { label: "CTA Effectiveness", score: 86 },
  { label: "Brand Consistency", score: 82 },
  { label: "Trust & Credibility", score: 90 },
  { label: "Audience Relevance", score: 85 },
  { label: "Platform Suitability", score: 88 },
  { label: "Technical Quality", score: 92 },
];

export default function LandingPage() {
  return (
    <div className="adautopsy-canvas min-h-screen text-[var(--text-primary)]">
      {/* Floating Glass Top Navigation */}
      <header className="glass-navbar sticky top-0 z-40">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--accent-border)] bg-[var(--accent-bg)] text-[var(--accent-bright)]">
              <Microscope className="h-4 w-4" />
            </div>
            <span className="text-[15px] font-semibold tracking-tight">AdAutopsy</span>
          </Link>

          <nav className="hidden items-center gap-6 text-sm text-[var(--text-secondary)] md:flex">
            <a href="#capabilities" className="transition hover:text-[var(--text-primary)]">
              Capabilities
            </a>
            <a href="#scoring" className="transition hover:text-[var(--text-primary)]">
              10-Dimension Score
            </a>
            <Link href="/pricing" className="transition hover:text-[var(--text-primary)]">
              Pricing
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <ThemeToggle />
            <Link
              href="/login"
              className="rounded-xl px-3.5 py-2 text-xs font-medium text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 text-xs font-semibold text-white shadow-[0_6px_20px_rgba(255,120,73,0.28)] transition hover:bg-[var(--accent-bright)]"
            >
              Start Free
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="adautopsy-grid-subtle relative overflow-hidden border-b border-[var(--border-subtle)]">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-24">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--accent-border)] bg-[var(--accent-bg)] px-3 py-1 text-xs font-medium text-[var(--accent-bright)]">
              <Sparkles className="h-3.5 w-3.5" />
              Evidence-Backed Advertising Intelligence
            </div>
            <h1 className="mt-5 text-4xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-5xl lg:text-[54px] lg:leading-[1.08]">
              Upload an ad. Discover what&apos;s wrong.{" "}
              <span className="text-[var(--accent-bright)]">Prove the fix worked.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-[var(--text-secondary)]">
              AdAutopsy dissects image, video, and copy creatives across 10 measurable dimensions,
              pinpoints weak video timestamps, generates 5 replacement angles, and connects creative
              scores to your real imported campaign results.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/login"
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-[var(--accent)] px-6 text-sm font-semibold text-white shadow-[0_8px_24px_rgba(255,120,73,0.3)] transition hover:bg-[var(--accent-bright)]"
              >
                Open Live Demo Workspace
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/pricing"
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-glass)] px-5 text-sm font-medium text-[var(--text-primary)] backdrop-blur-md transition hover:border-[var(--border-strong)]"
              >
                View Plans
              </Link>
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-5 text-xs text-[var(--text-muted)]">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-[var(--success)]" />
                Zero fabricated CTR/ROAS
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-[var(--success)]" />
                Interactive Video Timestamps
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-[var(--success)]" />
                Agency White-Label PDFs
              </span>
            </div>
          </div>

          {/* Live Diagnostic Preview Card */}
          <div className="lg:col-span-5">
            <GlassCard className="p-6">
              <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-4">
                <div>
                  <div className="text-xs font-medium text-[var(--text-muted)]">
                    Sample Diagnostic Snapshot
                  </div>
                  <div className="mt-0.5 text-sm font-semibold text-[var(--text-primary)]">
                    Kinetix Night Reset — 18s TikTok Video
                  </div>
                </div>
                <ScoreBadge score={86} grade="A-" size="md" />
              </div>

              {/* Mini Video Timeline preview */}
              <div className="mt-4">
                <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                  <span>Timestamped Moment Autopsy</span>
                  <span className="font-mono tabular-nums">0:00 — 0:18</span>
                </div>
                <div className="mt-2 grid grid-cols-4 gap-1.5">
                  <div className="rounded-lg border border-[var(--success)]/40 bg-[var(--success-bg)] px-2 py-1.5 text-center text-[10px] font-medium text-[var(--success)]">
                    0:00 Hook OK
                  </div>
                  <div className="rounded-lg border border-[var(--warning)]/40 bg-[var(--warning-bg)] px-2 py-1.5 text-center text-[10px] font-medium text-[var(--warning)]">
                    0:03 Proof
                  </div>
                  <div className="rounded-lg border border-[var(--info)]/40 bg-[var(--info-bg)] px-2 py-1.5 text-center text-[10px] font-medium text-[var(--info)]">
                    0:08 Pacing
                  </div>
                  <div className="rounded-lg border border-[var(--error)]/40 bg-[var(--error-bg)] px-2 py-1.5 text-center text-[10px] font-medium text-[var(--error)]">
                    0:15 Weak CTA
                  </div>
                </div>
              </div>

              {/* Mini findings */}
              <div className="mt-4 space-y-2.5">
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3">
                  <div className="flex items-center justify-between text-xs font-medium text-[var(--text-primary)]">
                    <span>Generic closing CTA (&quot;Learn More&quot;)</span>
                    <span className="text-[11px] font-semibold text-[var(--error)]">0:15–0:18</span>
                  </div>
                  <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                    Replace with specific action + risk reversal (&quot;Start 60-Day Trial&quot;) to lift click intent.
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--accent-border)] bg-[var(--accent-bg)] p-3">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--accent-bright)]">
                    <FlaskConical className="h-3.5 w-3.5" />
                    <span>5 Replacement Angles Ready &rarr; 1-Click A/B Experiment</span>
                  </div>
                </div>
              </div>
            </GlassCard>
          </div>
        </div>
      </section>

      {/* 6 Core Differentiators */}
      <section id="capabilities" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Built for performance marketers and agencies who demand evidence
          </h2>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            Every workflow connects directly from creative diagnosis to rewrite, experiment, client
            report, and real campaign validation.
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {DIFFERENTIATORS.map((item) => {
            const Icon = item.icon;
            return (
              <GlassCard key={item.title} className="p-6 hover:border-[var(--border-strong)]">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--accent-border)] bg-[var(--accent-bg)] text-[var(--accent-bright)]">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-[var(--text-primary)]">
                  {item.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {item.description}
                </p>
              </GlassCard>
            );
          })}
        </div>
      </section>

      {/* 10-Dimension Ad Health Score */}
      <section
        id="scoring"
        className="border-t border-[var(--border-subtle)] bg-[var(--bg-secondary)]/50"
      >
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
                10-Dimension Ad Health Score
              </h2>
              <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
                Deterministic creative auditing with transparent rationales and confidence bands.
              </p>
            </div>
            <Link
              href="/register"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent-bright)] hover:underline"
            >
              Run your first autopsy free <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {DIMENSIONS.map((d) => (
              <GlassCard key={d.label} solid className="p-4">
                <div className="flex items-center justify-between text-xs font-medium text-[var(--text-secondary)]">
                  <span className="truncate">{d.label}</span>
                  <span className="font-semibold text-[var(--text-primary)] tabular-nums">
                    {d.score}
                  </span>
                </div>
                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-secondary)]">
                  <div
                    className="h-full rounded-full bg-[var(--accent)]"
                    style={{ width: `${d.score}%` }}
                  />
                </div>
              </GlassCard>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-[var(--border-subtle)] py-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-[var(--text-muted)] sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <Microscope className="h-4 w-4 text-[var(--accent)]" />
            <span>AdAutopsy &mdash; Evidence-backed creative intelligence</span>
          </div>
          <div className="flex items-center gap-5">
            <Link href="/pricing" className="hover:text-[var(--text-primary)]">
              Pricing
            </Link>
            <Link href="/login" className="hover:text-[var(--text-primary)]">
              Sign in
            </Link>
            <Link href="/register" className="hover:text-[var(--text-primary)]">
              Create account
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
