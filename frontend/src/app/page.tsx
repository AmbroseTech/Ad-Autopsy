import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  FileText,
  FlaskConical,
  Microscope,
  ShieldCheck,
  Sparkles,
  Swords,
} from "lucide-react";

const DIMENSIONS = [
  "Hook Strength",
  "Message Clarity",
  "Value Proposition",
  "Visual Hierarchy",
  "CTA Effectiveness",
  "Brand Consistency",
  "Trust & Credibility",
  "Audience Relevance",
  "Platform Suitability",
  "Technical Quality",
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#0b0f19] text-slate-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#0b0f19]/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600/20 text-indigo-400 ring-1 ring-indigo-500/40">
              <Microscope className="h-4 w-4" />
            </div>
            <span className="text-lg font-bold tracking-tight text-white">AdAutopsy</span>
          </Link>
          <nav className="hidden items-center gap-8 text-sm text-slate-300 md:flex">
            <a href="#how-it-works" className="hover:text-white">How It Works</a>
            <a href="#health-score" className="hover:text-white">10-Point Score</a>
            <Link href="/pricing" className="hover:text-white">Pricing</Link>
          </nav>
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-lg px-4 py-2 text-sm font-medium text-slate-300 transition hover:text-white"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-500"
            >
              Start Free Audit
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-slate-800/70">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(99,102,241,0.18),_transparent_60%)]" />
        <div className="mx-auto max-w-7xl px-6 py-20 lg:py-28">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3.5 py-1 text-xs font-medium text-indigo-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              Evidence-backed creative intelligence &bull; Zero fabricated ad metrics
            </div>
            <h1 className="text-4xl font-bold tracking-tight text-white sm:text-6xl">
              Find out why your ads work, why they fail, and how to make them better.
            </h1>
            <p className="mt-6 text-lg leading-relaxed text-slate-300">
              Upload any image, video, or copy creative. AdAutopsy pinpoints the exact visual,
              structural, and messaging leaks with confidence scores, generates testable
              replacements, and connects directly to real campaign results.
            </p>
            <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 transition hover:bg-indigo-500"
              >
                Run Your First Autopsy
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login?demo=1"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-6 py-3.5 text-sm font-semibold text-slate-200 transition hover:border-slate-500 hover:text-white"
              >
                Explore Live Sample Report
              </Link>
            </div>
          </div>

          {/* Sample Autopsy Preview Card */}
          <div className="mx-auto mt-16 max-w-5xl rounded-2xl border border-slate-800 bg-[#111827]/95 p-6 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <div className="text-xs font-medium uppercase tracking-wider text-indigo-400">
                  Live Diagnostic Snapshot
                </div>
                <h2 className="mt-1 text-lg font-semibold text-white">
                  Kinetix Sleep — 28-Min Faster Rest (Meta 1:1)
                </h2>
              </div>
              <div className="flex items-center gap-3">
                <span className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-sm font-bold text-emerald-300">
                  Ad Health Score: 86.4 / 100 (B+)
                </span>
                <span className="rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs text-slate-300">
                  Confidence: 87%
                </span>
              </div>
            </div>
            <div className="mt-6 grid gap-4 md:grid-cols-3">
              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
                <div className="text-xs font-semibold uppercase text-emerald-400">Directly Observed</div>
                <div className="mt-1 text-sm font-semibold text-white">Strong Native 1:1 HD Format</div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                  1080x1080px creative with high figure-ground luminance contrast and quantified social proof in headline.
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
                <div className="text-xs font-semibold uppercase text-amber-400">Optimization Hypothesis</div>
                <div className="mt-1 text-sm font-semibold text-white">Test Curiosity vs Proof Hook</div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                  Split-test a pain-point opening line against the current proof headline while keeping the 60-day trial CTA fixed.
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
                <div className="text-xs font-semibold uppercase text-indigo-400">Next Action</div>
                <div className="mt-1 text-sm font-semibold text-white">5 Ready-to-Test Variations</div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                  Export a white-label client PDF report or push variations straight into the A/B Experiment Lab.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Core Capabilities */}
      <section id="how-it-works" className="mx-auto max-w-7xl px-6 py-20">
        <div className="max-w-2xl">
          <h2 className="text-3xl font-bold text-white">From diagnosis to winning creative</h2>
          <p className="mt-3 text-slate-400">
            Built for founders, performance marketers, and agencies who want disciplined creative evidence instead of vague AI opinions.
          </p>
        </div>
        <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[
            {
              icon: Microscope,
              title: "Deterministic Autopsy Engine",
              desc: "Inspects resolution, luminance contrast, aspect ratio, readability, hook triggers, CTA verbs, and trust markers even without external AI APIs.",
            },
            {
              icon: Sparkles,
              title: "Improvement Studio & Hook Lab",
              desc: "Generates differentiated rewrites across 10 strategic angles (direct, curiosity, benefit, trust, concise) with clear test hypotheses.",
            },
            {
              icon: Swords,
              title: "Creative Battle Comparisons",
              desc: "Put two creatives head-to-head across all 10 dimensions to see which wins each pillar and what single variable to split-test next.",
            },
            {
              icon: BarChart3,
              title: "Real Performance Analytics",
              desc: "Import actual campaign CSVs to calculate real CTR, CPC, CPM, CVR, and ROAS — zero fabricated numbers.",
            },
            {
              icon: FlaskConical,
              title: "A/B Experiment Lab",
              desc: "Track control vs challenger variants with automatic two-proportion z-test statistical significance checks.",
            },
            {
              icon: FileText,
              title: "Agency White-Label Reports",
              desc: "Export executive PDF autopsies and generate revocable public client share links without exposing workspace internals.",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl border border-slate-800 bg-[#111827]/80 p-6 transition hover:border-indigo-500/40"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-white">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 10 Dimensions */}
      <section id="health-score" className="border-y border-slate-800/80 bg-[#0e1424]/70 py-16">
        <div className="mx-auto max-w-7xl px-6">
          <h2 className="text-2xl font-bold text-white">The 10-Dimension Ad Health Score</h2>
          <p className="mt-2 text-sm text-slate-400">
            Every score includes explicit confidence and links directly to observable evidence.
          </p>
          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {DIMENSIONS.map((dim, i) => (
              <div
                key={dim}
                className="flex items-center gap-2.5 rounded-xl border border-slate-800 bg-[#111827] px-4 py-3 text-sm font-medium text-slate-200"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                <span>
                  {i + 1}. {dim}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-10 text-xs text-slate-500">
        <div>&copy; {new Date().getFullYear()} AdAutopsy. Evidence-backed advertising intelligence.</div>
        <div className="flex gap-6">
          <Link href="/pricing" className="hover:text-slate-300">Pricing</Link>
          <Link href="/login" className="hover:text-slate-300">Sign in</Link>
          <Link href="/register" className="hover:text-slate-300">Create account</Link>
        </div>
      </footer>
    </div>
  );
}
