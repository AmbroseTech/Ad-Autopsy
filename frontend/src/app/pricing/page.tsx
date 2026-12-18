import Link from "next/link";
import { Check, Microscope } from "lucide-react";

const TIERS = [
  {
    name: "Free",
    price: "$0",
    period: "/month",
    desc: "For solo founders running their first creative audits.",
    features: [
      "10 creative autopsies / month",
      "Image & copy diagnostics",
      "10-dimension Ad Health Score",
      "Basic PDF reports",
    ],
  },
  {
    name: "Pro",
    price: "$19",
    period: "/month",
    highlight: true,
    desc: "For growth marketers optimizing active ad spend.",
    features: [
      "100 creative autopsies / month",
      "Video timestamp diagnostics",
      "AI Improvement Studio & Hook Lab",
      "Performance CSV imports & A/B Lab",
      "Shareable PDF reports",
    ],
  },
  {
    name: "Agency",
    price: "$79",
    period: "/month",
    desc: "For agencies delivering branded client creative audits.",
    features: [
      "500 creative autopsies / month",
      "Multiple client workspaces",
      "White-label agency PDF reports",
      "Competitor intelligence & Creative Battle",
      "Team roles & revocable client links",
    ],
  },
  {
    name: "Business",
    price: "$149",
    period: "/month",
    desc: "For high-velocity creative teams and multi-brand orgs.",
    features: [
      "2,000 creative autopsies / month",
      "Priority background processing",
      "Unlimited collaborators",
      "Extended historical intelligence",
      "Dedicated audit & compliance logs",
    ],
  },
];

export default function PricingPage() {
  return (
    <div className="min-h-screen bg-[#0b0f19] text-slate-100">
      <header className="border-b border-slate-800/80 px-6 py-4">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <Link href="/" className="flex items-center gap-2 font-bold text-white">
            <Microscope className="h-5 w-5 text-indigo-400" />
            AdAutopsy
          </Link>
          <div className="flex items-center gap-4 text-sm">
            <Link href="/login" className="text-slate-300 hover:text-white">Sign in</Link>
            <Link href="/register" className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-500">
              Get Started
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-16">
        <div className="mx-auto max-w-2xl text-center">
          <h1 className="text-4xl font-bold text-white">Simple, transparent plans</h1>
          <p className="mt-3 text-slate-400">
            Start free with deterministic creative diagnostics. Upgrade anytime inside your workspace.
          </p>
        </div>

        <div className="mt-14 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {TIERS.map((tier) => (
            <div
              key={tier.name}
              className={`flex flex-col rounded-2xl border p-6 ${
                tier.highlight
                  ? "border-indigo-500 bg-indigo-950/20 shadow-xl shadow-indigo-900/20"
                  : "border-slate-800 bg-[#111827]"
              }`}
            >
              <div className="text-sm font-semibold text-indigo-300">{tier.name}</div>
              <div className="mt-3 flex items-baseline gap-1">
                <span className="text-4xl font-bold text-white">{tier.price}</span>
                <span className="text-xs text-slate-400">{tier.period}</span>
              </div>
              <p className="mt-2 text-xs text-slate-400">{tier.desc}</p>
              <ul className="mt-6 flex-1 space-y-2.5 text-xs text-slate-300">
                {tier.features.map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <Link
                href="/register"
                className={`mt-6 block rounded-lg py-2.5 text-center text-xs font-semibold transition ${
                  tier.highlight
                    ? "bg-indigo-600 text-white hover:bg-indigo-500"
                    : "border border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-500"
                }`}
              >
                Choose {tier.name}
              </Link>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
