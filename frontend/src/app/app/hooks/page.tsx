"use client";

import { useCallback, useState } from "react";
import { MessageSquare, Send, Sparkles } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { GlassCard, GlassTabBar, PrimaryButton } from "@/components/ui";
import { apiFetch } from "@/lib/api";

interface HookRow {
  id: string;
  platform: string;
  angle: string;
  hook_text: string;
  opening_visual_direction: string;
  estimated_attention_rationale: string;
}

interface StrategistReply {
  answer: string;
  grounded_in: Record<string, unknown>;
}

export default function HookLabPage() {
  const [workspaceId, setWorkspaceId] = useState("");
  const [tab, setTab] = useState("hooks");
  const [hooks, setHooks] = useState<HookRow[]>([]);
  const [productName, setProductName] = useState("Kinetix Sleep Drops");
  const [audience, setAudience] = useState("Remote professionals aged 26-44");
  const [platform, setPlatform] = useState("tiktok");
  const [generating, setGenerating] = useState(false);

  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<Array<{ role: "user" | "assistant"; text: string }>>([]);
  const [asking, setAsking] = useState(false);

  const loadData = useCallback(async (wsId: string) => {
    setWorkspaceId(wsId);
    const list = await apiFetch<HookRow[]>(`/hooks?workspace_id=${wsId}`).catch(() => []);
    setHooks(list);
  }, []);

  const handleGenerateHooks = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspaceId) return;
    setGenerating(true);
    try {
      const created = await apiFetch<HookRow[]>("/hooks/generate", {
        method: "POST",
        body: JSON.stringify({
          workspace_id: workspaceId,
          product_name: productName,
          audience,
          platform,
          count: 5,
        }),
      });
      setHooks((prev) => [...created, ...prev]);
    } finally {
      setGenerating(false);
    }
  };

  const handleAskStrategist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspaceId || !question.trim()) return;
    const q = question.trim();
    setQuestion("");
    setMessages((prev) => [...prev, { role: "user", text: q }]);
    setAsking(true);
    try {
      const res = await apiFetch<StrategistReply>("/assistant/chat", {
        method: "POST",
        body: JSON.stringify({ workspace_id: workspaceId, question: q }),
      });
      setMessages((prev) => [...prev, { role: "assistant", text: res.answer }]);
    } finally {
      setAsking(false);
    }
  };

  return (
    <AppShell onWorkspaceReady={loadData}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              Hook Lab &amp; AI Strategist
            </h1>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Generate scroll-stopping opening hooks with visual direction or query your workspace
              diagnostics.
            </p>
          </div>
          <GlassTabBar
            tabs={[
              { id: "hooks", label: "Hook Lab", count: hooks.length, icon: <Sparkles className="h-3.5 w-3.5" /> },
              { id: "strategist", label: "AI Strategist", icon: <MessageSquare className="h-3.5 w-3.5" /> },
            ]}
            activeId={tab}
            onChange={setTab}
          />
        </div>

        {tab === "hooks" ? (
          <div className="space-y-5">
            <GlassCard className="p-5">
              <form onSubmit={handleGenerateHooks} className="grid gap-3 md:grid-cols-12 md:items-end">
                <div className="md:col-span-4">
                  <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                    Product or Offer
                  </label>
                  <input
                    required
                    value={productName}
                    onChange={(e) => setProductName(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
                <div className="md:col-span-4">
                  <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                    Target Audience
                  </label>
                  <input
                    required
                    value={audience}
                    onChange={(e) => setAudience(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                    Platform
                  </label>
                  <select
                    value={platform}
                    onChange={(e) => setPlatform(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                  >
                    <option value="tiktok">TikTok</option>
                    <option value="meta">Meta</option>
                    <option value="youtube">YouTube</option>
                    <option value="linkedin">LinkedIn</option>
                  </select>
                </div>
                <div className="md:col-span-2">
                  <PrimaryButton type="submit" loading={generating} className="w-full">
                    <Sparkles className="h-4 w-4" />
                    Generate 5
                  </PrimaryButton>
                </div>
              </form>
            </GlassCard>

            <div className="grid gap-4 md:grid-cols-2">
              {hooks.map((h) => (
                <GlassCard key={h.id} solid className="p-5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="rounded-lg border border-[var(--accent-border)] bg-[var(--accent-bg)] px-2 py-0.5 font-semibold uppercase text-[var(--accent-bright)]">
                      {h.angle}
                    </span>
                    <span className="uppercase text-[var(--text-muted)]">{h.platform}</span>
                  </div>
                  <p className="mt-3 text-sm font-semibold text-[var(--text-primary)]">
                    &ldquo;{h.hook_text}&rdquo;
                  </p>
                  <p className="mt-2 text-xs text-[var(--text-secondary)]">
                    <strong className="text-[var(--text-primary)]">Visual Direction:</strong>{" "}
                    {h.opening_visual_direction}
                  </p>
                  <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                    {h.estimated_attention_rationale}
                  </p>
                </GlassCard>
              ))}
            </div>
          </div>
        ) : (
          <GlassCard className="flex min-h-[420px] flex-col justify-between p-5">
            <div className="space-y-3 overflow-y-auto">
              {messages.length === 0 ? (
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-4 text-xs text-[var(--text-secondary)]">
                  Ask anything grounded in your workspace&apos;s real analyses — e.g.{" "}
                  <span className="text-[var(--accent-bright)]">
                    &ldquo;What is our weakest creative dimension right now and how should we fix it?&rdquo;
                  </span>
                </div>
              ) : (
                messages.map((m, i) => (
                  <div
                    key={i}
                    className={`max-w-2xl rounded-2xl px-4 py-3 text-xs leading-relaxed ${
                      m.role === "user"
                        ? "ml-auto bg-[var(--accent)] text-white"
                        : "border border-[var(--border-subtle)] bg-[var(--bg-secondary)] text-[var(--text-primary)]"
                    }`}
                  >
                    {m.text}
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleAskStrategist} className="mt-4 flex gap-2">
              <input
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask your creative strategist..."
                className="h-10 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
              <PrimaryButton type="submit" loading={asking}>
                <Send className="h-4 w-4" />
                Ask
              </PrimaryButton>
            </form>
          </GlassCard>
        )}
      </div>
    </AppShell>
  );
}
