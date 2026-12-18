"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { Microscope, Upload } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { apiFetch, type Analysis, type Creative } from "@/lib/api";

export default function CreativesPage() {
  const router = useRouter();
  const [workspaceId, setWorkspaceId] = useState("");
  const [creatives, setCreatives] = useState<Creative[]>([]);
  const [title, setTitle] = useState("");
  const [platform, setPlatform] = useState("meta");
  const [headline, setHeadline] = useState("");
  const [primaryText, setPrimaryText] = useState("");
  const [ctaText, setCtaText] = useState("Start Free Trial");
  const [targetAudience, setTargetAudience] = useState("");
  const [landingUrl, setLandingUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [analyzingId, setAnalyzingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const loadCreatives = useCallback(async (wsId: string) => {
    setWorkspaceId(wsId);
    const list = await apiFetch<Creative[]>(`/creatives?workspace_id=${wsId}`);
    setCreatives(list);
  }, []);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspaceId) return;
    setError("");
    setSubmitting(true);
    try {
      const form = new FormData();
      form.append("workspace_id", workspaceId);
      form.append("title", title);
      form.append("platform", platform);
      form.append("creative_type", file ? (file.type.startsWith("video/") ? "video" : "image") : "text");
      if (headline) form.append("headline", headline);
      if (primaryText) form.append("primary_text", primaryText);
      if (ctaText) form.append("cta_text", ctaText);
      if (targetAudience) form.append("target_audience", targetAudience);
      if (landingUrl) form.append("landing_page_url", landingUrl);
      if (file) form.append("file", file);

      const created = await apiFetch<Creative>("/creatives", {
        method: "POST",
        body: form,
      });

      // Automatically trigger autopsy and navigate to report
      const analysis = await apiFetch<Analysis>("/analyses?sync=true", {
        method: "POST",
        body: JSON.stringify({ workspace_id: workspaceId, creative_id: created.id }),
      });
      router.push(`/app/analyses/${analysis.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const runAutopsy = async (creativeId: string) => {
    if (!workspaceId) return;
    setAnalyzingId(creativeId);
    setError("");
    try {
      const analysis = await apiFetch<Analysis>("/analyses?sync=true", {
        method: "POST",
        body: JSON.stringify({ workspace_id: workspaceId, creative_id: creativeId }),
      });
      router.push(`/app/analyses/${analysis.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Analysis failed.");
    } finally {
      setAnalyzingId(null);
    }
  };

  return (
    <AppShell onWorkspaceReady={loadCreatives}>
      <div className="space-y-8">
        <div>
          <h1 className="text-2xl font-bold text-white">Creative Library &amp; Ingestion</h1>
          <p className="mt-1 text-sm text-slate-400">
            Upload an image, video, or copy creative to run a 10-dimension evidence-backed autopsy.
          </p>
        </div>

        {/* Upload Form */}
        <form
          onSubmit={handleUpload}
          className="rounded-2xl border border-slate-800 bg-[#111827] p-6"
        >
          <div className="flex items-center gap-2 text-base font-semibold text-white">
            <Upload className="h-4 w-4 text-indigo-400" />
            Submit New Ad Creative
          </div>

          {error && (
            <div className="mt-4 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
              {error}
            </div>
          )}

          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Creative Title *</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Q1 Retargeting Hero — Meta 4:5"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Target Platform</label>
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              >
                <option value="meta">Meta (Facebook / Instagram)</option>
                <option value="tiktok">TikTok</option>
                <option value="youtube">YouTube</option>
                <option value="linkedin">LinkedIn</option>
                <option value="google">Google Display</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Headline</label>
              <input
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder="Why 10,000 teams cut onboarding time in half"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Call to Action (CTA)</label>
              <input
                value={ctaText}
                onChange={(e) => setCtaText(e.target.value)}
                placeholder="Start Free Audit"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div className="md:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-300">Primary Ad Copy</label>
              <textarea
                rows={2}
                value={primaryText}
                onChange={(e) => setPrimaryText(e.target.value)}
                placeholder="Explain the core offer, benefit, and any trust signals..."
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Target Audience</label>
              <input
                value={targetAudience}
                onChange={(e) => setTargetAudience(e.target.value)}
                placeholder="B2B SaaS founders spending $10k+/mo on paid social"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Landing Page URL (SSRF-validated)
              </label>
              <input
                type="url"
                value={landingUrl}
                onChange={(e) => setLandingUrl(e.target.value)}
                placeholder="https://yourdomain.com/offer"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div className="md:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Creative Asset (PNG, JPG, WebP, MP4, WebM — optional for copy-only ads)
              </label>
              <input
                type="file"
                accept="image/*,video/mp4,video/webm,video/quicktime"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="block w-full text-xs text-slate-300 file:mr-4 file:rounded-lg file:border-0 file:bg-indigo-600/20 file:px-4 file:py-2 file:text-xs file:font-semibold file:text-indigo-300 hover:file:bg-indigo-600/30"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            <Microscope className="h-4 w-4" />
            {submitting ? "Uploading & Running Autopsy..." : "Upload & Run Autopsy"}
          </button>
        </form>

        {/* Creative Grid */}
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {creatives.map((c) => (
            <div
              key={c.id}
              className="flex flex-col overflow-hidden rounded-2xl border border-slate-800 bg-[#111827]"
            >
              <div className="relative h-44 bg-slate-900">
                {c.thumbnail_url || c.file_url ? (
                  <img
                    src={c.thumbnail_url || c.file_url || ""}
                    alt={c.title}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-xs text-slate-500">
                    Copy-only creative
                  </div>
                )}
                <span className="absolute left-3 top-3 rounded-md bg-slate-950/80 px-2 py-0.5 text-[11px] font-semibold uppercase text-indigo-300">
                  {c.platform}
                </span>
                {c.is_sample && (
                  <span className="absolute right-3 top-3 rounded-md bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold uppercase text-amber-300">
                    Sample
                  </span>
                )}
              </div>
              <div className="flex flex-1 flex-col p-4">
                <h3 className="text-sm font-semibold text-white">{c.title}</h3>
                {c.headline && (
                  <p className="mt-1.5 line-clamp-2 text-xs text-slate-400">“{c.headline}”</p>
                )}
                <div className="mt-auto pt-4">
                  <button
                    onClick={() => runAutopsy(c.id)}
                    disabled={analyzingId === c.id}
                    className="w-full rounded-lg border border-indigo-500/40 bg-indigo-600/15 py-2 text-xs font-semibold text-indigo-300 transition hover:bg-indigo-600/25 disabled:opacity-50"
                  >
                    {analyzingId === c.id ? "Analyzing..." : "Run Fresh Autopsy"}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
