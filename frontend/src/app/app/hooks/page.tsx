"use client";

import { useCallback, useState } from "react";
import { MessageSquare, Sparkles } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { apiFetch } from "@/lib/api";

interface HookItem {
  id: string;
  product_name: string;
  platform: string;
  angle: string;
  hook_text: string;
  opening_visual_direction: string;
  estimated_attention_rationale: string;
}

export default function HookLabPage() {
  const [workspaceId, setWorkspaceId] = useState("");
  const [hooks, setHooks] = useState<HookItem[]>([]);
  const [productName, setProductName] = useState("Kinetix Sleep Drops");
  const [audience, setAudience] = useState("remote founders");
  const [platform, setPlatform] = useState("meta");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");

  const load = useCallback(async (wsId: string) => {
    setWorkspaceId(wsId);
    const list = await apiFetch<HookItem[]>(`/hooks?workspace_id=${wsId}`);
    setHooks(list);
  }, []);

  const generateHooks = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspaceId) return;
    const created = await apiFetch<HookItem[]>("/hooks/generate", {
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
  };

  const askStrategist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspaceId || !question.trim()) return;
    const res = await apiFetch<{ answer: string }>("/assistant/chat", {
      method: "POST",
      body: JSON.stringify({ workspace_id: workspaceId, question }),
    });
    setAnswer(res.answer);
  };

  return (
    <AppShell onWorkspaceReady={load}>
      <div className="space-y-8">
        <div>
          <h1 className="text-2xl font-bold text-white">Hook Lab &amp; AI Marketing Strategist</h1>
          <p className="mt-1 text-sm text-slate-400">
            Engineer scroll-stopping first 3 seconds and ask questions grounded in your workspace autopsies.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <form onSubmit={generateHooks} className="rounded-2xl border border-slate-800 bg-[#111827] p-6 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Sparkles className="h-4 w-4 text-indigo-400" />
              Generate Platform-Adapted Hooks
            </div>
            <input
              required
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              placeholder="Product or Offer"
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
            />
            <input
              required
              value={audience}
              onChange={(e) => setAudience(e.target.value)}
              placeholder="Target Audience"
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
            />
            <select
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
            >
              <option value="meta">Meta Feed / Reels</option>
              <option value="tiktok">TikTok</option>
              <option value="youtube">YouTube Shorts</option>
              <option value="linkedin">LinkedIn</option>
            </select>
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
            >
              Generate 5 Hooks
            </button>
          </form>

          <form onSubmit={askStrategist} className="rounded-2xl border border-slate-800 bg-[#111827] p-6 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <MessageSquare className="h-4 w-4 text-emerald-400" />
              AI Marketing Strategist
            </div>
            <textarea
              rows={3}
              required
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask e.g. 'What A/B test should we run next to lift CTR?'"
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
            />
            <button
              type="submit"
              className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
            >
              Ask Strategist
            </button>
            {answer && (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-4 text-xs leading-relaxed text-emerald-100">
                {answer}
              </div>
            )}
          </form>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {hooks.map((h) => (
            <div key={h.id} className="rounded-2xl border border-slate-800 bg-[#111827] p-5">
              <div className="flex items-center justify-between text-xs">
                <span className="rounded bg-indigo-500/15 px-2 py-0.5 font-semibold text-indigo-300">
                  {h.angle}
                </span>
                <span className="uppercase text-slate-500">{h.platform}</span>
              </div>
              <p className="mt-3 text-sm font-semibold text-white">“{h.hook_text}”</p>
              <p className="mt-2 text-xs text-slate-400">
                <strong>Opening visual:</strong> {h.opening_visual_direction}
              </p>
              <p className="mt-1 text-xs text-slate-500">{h.estimated_attention_rationale}</p>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
