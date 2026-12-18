"use client";

import Link from "next/link";
import { Check, Microscope } from "lucide-react";
import { GlassCard, ThemeToggle } from "@/components/ui";

const PLANS = [
  {
    code: "free",
    name: "Free",
    price: "$0",
    period: "/mo",
    description: "Solo founders testing initial creative hypotheses.",
    features: [
      "10 creative autopsies / month",
      "10-dimension Ad Health Score",
      "Video timestamp diagnostics",
      "CSV performance import",
    ],
  },
  {
    code: "pro",
    name: "Pro",
    price: "$19",
    period: "/mo",
    featured: true,
    description: "Performance marketers optimizing active ad accounts.",
    features: [
      "100 creative autopsies / month",
      "AI Improvement Studio (5 angles)",
      "Creative Battle comparisons",
      "Campaign-to-creative correlations",
      "A/B Experiment significance lab",
    ],
  },
  {
    code: "agency",
    name: "Agency",
    price: "$79",
    period: "/mo",
    description: "Agencies delivering branded creative audits to clients.",
    features: [
      "500 creative autopsies / month",
      "White-label client PDF reports",
      "Revocable public share links",
      "Multi-brand workspaces & roles",
    ],
  },
  {
    code: "business",
    name: "Business",
    price: "$199",
    period: "/mo",
    description: "High-volume growth teams with custom governance.",
    features: [
      "2,500 creative autopsies / month",
      "Unlimited team seats",
      "Dedicated audit log exports",
      "Priority processing queue",
    ],
  },
];

export default function PricingPage() {
  return (
    <div className="adautopsy-canvas min-h-screen text-[var(--text-primary)]">
      <header className="glass-navbar sticky top-0 z-40">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--accent-border)] bg-[var(--accent-bg)] text-[var(--accent-bright)]">
              <Microscope className="h-4 w-4" />
            </div>
            <span className="text-[15px] font-semibold tracking-tight">AdAutopsy</span>
          </Link>
          <div className="flex items-center gap-2.5">
            <ThemeToggle />
            <Link
              href="/login"
              className="rounded-xl px-3.5 py-2 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="inline-flex h-9 items-center rounded-xl bg-[var(--accent)] px-4 text-xs font-semibold text-white hover:bg-[var(--accent-bright)]"
            >
              Get started
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Simple, transparent plans for every growth team
          </h1>
          <p className="mt-3 text-sm text-[var(--text-secondary)]">
            Every tier includes deterministic creative auditing, video timestamps, and zero
            fabricated performance metrics.
          </p>
        </div>

        <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {PLANS.map((plan) => (
            <GlassCard
              key={plan.code}
              className={`flex flex-col p-6 ${
                plan.featured ? "border-[var(--accent-border)] ring-1 ring-[var(--accent-border)]" : ""
              }`}
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-[var(--text-primary)]">{plan.name}</h2>
                {plan.featured && (
                  <span className="rounded-full border border-[var(--accent-border)] bg-[var(--accent-bg)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--accent-bright)]">
                    Most popular
                  </span>
                )}
              </div>
              <div className="mt-4 flex items-baseline gap-1">
                <span className="text-3xl font-semibold tracking-tight tabular-nums">
                  {plan.price}
                </span>
                <span className="text-xs text-[var(--text-muted)]">{plan.period}</span>
              </div>
              <p className="mt-2 text-xs text-[var(--text-secondary)]">{plan.description}</p>

              <ul className="mt-6 flex-1 space-y-2.5 text-xs text-[var(--text-secondary)]">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--success)]" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>

              <Link
                href="/register"
                className={`mt-6 inline-flex h-10 items-center justify-center rounded-xl text-xs font-semibold transition ${
                  plan.featured
                    ? "bg-[var(--accent)] text-white shadow-[0_6px_18px_rgba(255,120,73,0.28)] hover:bg-[var(--accent-bright)]"
                    : "border border-[var(--border-subtle)] bg-transparent text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)]"
                }`}
              >
                Choose {plan.name}
              </Link>
            </GlassCard>
          ))}
        </div>
      </main>
    </div>
  );
}
