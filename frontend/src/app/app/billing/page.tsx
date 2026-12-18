"use client";

import { useCallback, useState } from "react";
import { Check, CreditCard, ShieldCheck } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import {
  GlassCard,
  PrimaryButton,
  SecondaryButton,
  StatusIndicator,
} from "@/components/ui";
import { apiFetch, type SubscriptionInfo } from "@/lib/api";

interface BillingPlan {
  code: string;
  name: string;
  monthly_price_usd: number;
  monthly_analysis_limit: number;
  features: string[];
}

interface CheckoutResponse {
  mode: string;
  merchant_reference: string;
  checkout_url?: string | null;
  message: string;
}

export default function BillingPage() {
  const [workspaceId, setWorkspaceId] = useState("");
  const [plans, setPlans] = useState<BillingPlan[]>([]);
  const [sub, setSub] = useState<SubscriptionInfo | null>(null);
  const [pendingRef, setPendingRef] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyCode, setBusyCode] = useState<string | null>(null);

  const loadData = useCallback(async (wsId: string) => {
    setWorkspaceId(wsId);
    const [pList, sInfo] = await Promise.all([
      apiFetch<BillingPlan[]>("/billing/plans"),
      apiFetch<SubscriptionInfo>(`/billing/subscription?workspace_id=${wsId}`),
    ]);
    setPlans(pList);
    setSub(sInfo);
  }, []);

  const handleSelectPlan = async (planCode: string) => {
    if (!workspaceId) return;
    setBusyCode(planCode);
    setNotice(null);
    setPendingRef(null);
    try {
      const res = await apiFetch<CheckoutResponse>("/billing/checkout", {
        method: "POST",
        body: JSON.stringify({ workspace_id: workspaceId, plan_code: planCode, currency: "USD" }),
      });
      if (res.checkout_url) {
        window.location.href = res.checkout_url;
        return;
      }
      setPendingRef(res.merchant_reference);
      setNotice(res.message);
    } finally {
      setBusyCode(null);
    }
  };

  const handleDevConfirm = async () => {
    if (!workspaceId || !pendingRef) return;
    const updated = await apiFetch<SubscriptionInfo>("/billing/dev-confirm", {
      method: "POST",
      body: JSON.stringify({ workspace_id: workspaceId, merchant_reference: pendingRef }),
    });
    setSub(updated);
    setPendingRef(null);
    setNotice(`Subscription upgraded to ${updated.plan_name}.`);
  };

  const pct = sub
    ? Math.min(100, Math.round((sub.analyses_used_this_period / Math.max(1, sub.monthly_analysis_limit)) * 100))
    : 0;

  return (
    <AppShell onWorkspaceReady={loadData}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
            Plan &amp; Billing
          </h1>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Manage workspace allowances, agency white-label access, and subscription billing.
          </p>
        </div>

        {sub && (
          <GlassCard className="p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--accent-border)] bg-[var(--accent-bg)] text-[var(--accent-bright)]">
                  <CreditCard className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-[var(--text-primary)]">
                    Current Plan: {sub.plan_name}
                  </div>
                  <div className="text-xs text-[var(--text-secondary)] tabular-nums">
                    {sub.analyses_used_this_period} of {sub.monthly_analysis_limit} monthly
                    autopsies used ({pct}%)
                  </div>
                </div>
              </div>
              <StatusIndicator status="success" label={sub.status} />
            </div>

            <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-secondary)]">
              <div
                className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>
          </GlassCard>
        )}

        {notice && (
          <GlassCard solid className="flex flex-wrap items-center justify-between gap-3 border-[var(--accent-border)] p-4 text-xs">
            <div className="flex items-center gap-2 text-[var(--text-primary)]">
              <ShieldCheck className="h-4 w-4 text-[var(--accent-bright)]" />
              <span>{notice}</span>
            </div>
            {pendingRef && (
              <PrimaryButton onClick={handleDevConfirm} className="h-8 text-xs">
                Confirm Plan Upgrade (Sandbox)
              </PrimaryButton>
            )}
          </GlassCard>
        )}

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {plans.map((plan) => {
            const isCurrent = sub?.plan_code === plan.code;
            return (
              <GlassCard
                key={plan.code}
                className={`flex flex-col p-5 ${
                  isCurrent ? "border-[var(--accent-border)] ring-1 ring-[var(--accent-border)]" : ""
                }`}
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-[var(--text-primary)]">{plan.name}</h2>
                  {isCurrent && <StatusIndicator status="success" label="Active" />}
                </div>
                <div className="mt-3 flex items-baseline gap-1">
                  <span className="text-3xl font-semibold tracking-tight tabular-nums">
                    ${plan.monthly_price_usd}
                  </span>
                  <span className="text-xs text-[var(--text-muted)]">/mo</span>
                </div>
                <div className="mt-1 text-xs text-[var(--text-secondary)] tabular-nums">
                  {plan.monthly_analysis_limit.toLocaleString()} autopsies / month
                </div>

                <ul className="mt-5 flex-1 space-y-2 text-xs text-[var(--text-secondary)]">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--success)]" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-6">
                  {isCurrent ? (
                    <SecondaryButton disabled className="w-full">
                      Current Plan
                    </SecondaryButton>
                  ) : (
                    <PrimaryButton
                      onClick={() => handleSelectPlan(plan.code)}
                      loading={busyCode === plan.code}
                      className="w-full"
                    >
                      Upgrade to {plan.name}
                    </PrimaryButton>
                  )}
                </div>
              </GlassCard>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
}
