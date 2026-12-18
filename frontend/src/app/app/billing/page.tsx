"use client";

import { useCallback, useState } from "react";
import { Check, CreditCard } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { apiFetch, type SubscriptionInfo } from "@/lib/api";

interface PlanItem {
  code: string;
  name: string;
  monthly_price_usd: number;
  monthly_analysis_limit: number;
  features: string[];
}

interface CheckoutResult {
  merchant_reference: string;
  checkout_url?: string | null;
  status: string;
  mode: string;
  message: string;
}

export default function BillingPage() {
  const [workspaceId, setWorkspaceId] = useState("");
  const [plans, setPlans] = useState<PlanItem[]>([]);
  const [sub, setSub] = useState<SubscriptionInfo | null>(null);
  const [checkoutInfo, setCheckoutInfo] = useState<CheckoutResult | null>(null);
  const [busyPlan, setBusyPlan] = useState<string | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async (wsId: string) => {
    setWorkspaceId(wsId);
    const [planRes, subRes] = await Promise.all([
      apiFetch<{ plans: PlanItem[] }>("/billing/plans"),
      apiFetch<SubscriptionInfo>(`/billing/subscription?workspace_id=${wsId}`),
    ]);
    setPlans(planRes.plans);
    setSub(subRes);
  }, []);

  const handleSelectPlan = async (planCode: string) => {
    if (!workspaceId) return;
    setError("");
    setBusyPlan(planCode);
    setCheckoutInfo(null);
    try {
      const res = await apiFetch<CheckoutResult>("/billing/checkout", {
        method: "POST",
        body: JSON.stringify({
          workspace_id: workspaceId,
          plan_code: planCode,
          currency: "USD",
        }),
      });
      if (res.checkout_url) {
        window.location.href = res.checkout_url;
        return;
      }
      setCheckoutInfo(res);
      await load(workspaceId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start checkout.");
    } finally {
      setBusyPlan(null);
    }
  };

  const handleDevConfirm = async () => {
    if (!workspaceId || !checkoutInfo) return;
    const updated = await apiFetch<SubscriptionInfo>("/billing/dev-confirm", {
      method: "POST",
      body: JSON.stringify({
        workspace_id: workspaceId,
        merchant_reference: checkoutInfo.merchant_reference,
      }),
    });
    setSub(updated);
    setCheckoutInfo(null);
  };

  return (
    <AppShell onWorkspaceReady={load}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-white">Plan &amp; Billing</h1>
          <p className="mt-1 text-sm text-slate-400">
            Manage your workspace subscription, monthly analysis allowance, and upgrades.
          </p>
        </div>

        {sub && (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-indigo-500/30 bg-indigo-950/20 p-5">
            <div className="flex items-center gap-3">
              <CreditCard className="h-5 w-5 text-indigo-400" />
              <div>
                <div className="text-sm font-semibold text-white">
                  Current Plan: {sub.plan_name} ({sub.status})
                </div>
                <div className="text-xs text-slate-400">
                  Usage this period: {sub.analyses_used_this_period} of {sub.monthly_analysis_limit} creative autopsies
                </div>
              </div>
            </div>
            <div className="h-2.5 w-48 overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-indigo-500"
                style={{
                  width: `${Math.min(100, (sub.analyses_used_this_period / Math.max(sub.monthly_analysis_limit, 1)) * 100)}%`,
                }}
              />
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-xs text-rose-300">
            {error}
          </div>
        )}

        {checkoutInfo && (
          <div className="rounded-2xl border border-amber-500/40 bg-amber-950/20 p-5 text-xs text-amber-100">
            <div className="font-semibold">Checkout Reference: {checkoutInfo.merchant_reference}</div>
            <p className="mt-1 text-amber-200/90">{checkoutInfo.message}</p>
            {checkoutInfo.mode === "development" && (
              <button
                onClick={handleDevConfirm}
                className="mt-3 rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400"
              >
                Simulate Verified Payment (Development Only)
              </button>
            )}
          </div>
        )}

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {plans.map((p) => {
            const isCurrent = sub?.plan_code === p.code;
            return (
              <div
                key={p.code}
                className={`flex flex-col rounded-2xl border p-5 ${
                  isCurrent
                    ? "border-emerald-500/50 bg-emerald-950/10"
                    : "border-slate-800 bg-[#111827]"
                }`}
              >
                <div className="text-sm font-semibold text-indigo-300">{p.name}</div>
                <div className="mt-2 flex items-baseline gap-1">
                  <span className="text-3xl font-bold text-white">${p.monthly_price_usd}</span>
                  <span className="text-xs text-slate-400">/mo</span>
                </div>
                <ul className="mt-5 flex-1 space-y-2 text-xs text-slate-300">
                  {p.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <button
                  disabled={isCurrent || busyPlan === p.code}
                  onClick={() => handleSelectPlan(p.code)}
                  className={`mt-5 rounded-lg py-2 text-xs font-semibold transition ${
                    isCurrent
                      ? "bg-emerald-500/20 text-emerald-300"
                      : "bg-indigo-600 text-white hover:bg-indigo-500 disabled:opacity-50"
                  }`}
                >
                  {isCurrent
                    ? "Active Plan"
                    : busyPlan === p.code
                    ? "Starting Checkout..."
                    : p.monthly_price_usd === 0
                    ? "Switch to Free"
                    : `Upgrade to ${p.name}`}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
}
