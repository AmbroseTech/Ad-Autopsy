"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import {
  CheckSquare,
  Film,
  Grid,
  Image as ImageIcon,
  List,
  Play,
  Plus,
  Square,
  Type,
  Upload,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import {
  EmptyState,
  GlassCard,
  Modal,
  PrimaryButton,
  ScoreBadge,
  SearchInput,
  SecondaryButton,
} from "@/components/ui";
import { apiFetch, type Analysis, type Creative } from "@/lib/api";

export default function CreativeLibraryPage() {
  const router = useRouter();
  const [workspaceId, setWorkspaceId] = useState("");
  const [creatives, setCreatives] = useState<Creative[]>([]);
  const [analyses, setAnalyses] = useState<Analysis[]>([]);
  const [search, setSearch] = useState("");
  const [platformFilter, setPlatformFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [sortBy, setSortBy] = useState<"newest" | "score_desc" | "score_asc">("newest");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [uploadOpen, setUploadOpen] = useState(false);

  // Upload form state
  const [title, setTitle] = useState("");
  const [creativeType, setCreativeType] = useState("image");
  const [platform, setPlatform] = useState("meta");
  const [headline, setHeadline] = useState("");
  const [primaryText, setPrimaryText] = useState("");
  const [ctaText, setCtaText] = useState("");
  const [audience, setAudience] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async (wsId: string) => {
    setWorkspaceId(wsId);
    const [cList, aList] = await Promise.all([
      apiFetch<Creative[]>(`/creatives?workspace_id=${wsId}`),
      apiFetch<Analysis[]>(`/analyses?workspace_id=${wsId}`),
    ]);
    setCreatives(cList);
    setAnalyses(aList);
  }, []);

  const latestAnalysisByCreative = useMemo(() => {
    const map = new Map<string, Analysis>();
    for (const a of analyses) {
      if (!map.has(a.creative_id)) map.set(a.creative_id, a);
    }
    return map;
  }, [analyses]);

  const filtered = useMemo(() => {
    return creatives
      .filter((c) => {
        if (platformFilter !== "all" && c.platform !== platformFilter) return false;
        if (typeFilter !== "all" && c.creative_type !== typeFilter) return false;
        if (search.trim()) {
          const q = search.toLowerCase();
          return (
            c.title.toLowerCase().includes(q) ||
            (c.headline || "").toLowerCase().includes(q) ||
            c.platform.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "newest") {
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        }
        const sa = latestAnalysisByCreative.get(a.id)?.overall_score ?? -1;
        const sb = latestAnalysisByCreative.get(b.id)?.overall_score ?? -1;
        return sortBy === "score_desc" ? sb - sa : sa - sb;
      });
  }, [creatives, platformFilter, typeFilter, search, sortBy, latestAnalysisByCreative]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleUploadAndAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspaceId) return;
    setError(null);
    setSubmitting(true);
    try {
      const form = new FormData();
      form.append("workspace_id", workspaceId);
      form.append("title", title);
      form.append("creative_type", creativeType);
      form.append("platform", platform);
      if (headline) form.append("headline", headline);
      if (primaryText) form.append("primary_text", primaryText);
      if (ctaText) form.append("cta_text", ctaText);
      if (audience) form.append("target_audience", audience);
      if (file) form.append("file", file);

      const created = await apiFetch<Creative>("/creatives", {
        method: "POST",
        body: form,
      });

      const analysis = await apiFetch<Analysis>("/analyses", {
        method: "POST",
        body: JSON.stringify({ workspace_id: workspaceId, creative_id: created.id }),
      });

      setUploadOpen(false);
      router.push(`/app/analyses/${analysis.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const runAnalysisForCreative = async (creativeId: string) => {
    const analysis = await apiFetch<Analysis>("/analyses", {
      method: "POST",
      body: JSON.stringify({ workspace_id: workspaceId, creative_id: creativeId }),
    });
    router.push(`/app/analyses/${analysis.id}`);
  };

  return (
    <AppShell onWorkspaceReady={loadData}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              Creative Library
            </h1>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Upload image, video, or copy ads and launch deterministic 10-dimension autopsies.
            </p>
          </div>
          <PrimaryButton onClick={() => setUploadOpen(true)}>
            <Plus className="h-4 w-4" />
            Upload &amp; Analyze Ad
          </PrimaryButton>
        </div>

        {/* Filter, Search, Sort & View Controls */}
        <GlassCard className="flex flex-wrap items-center justify-between gap-3 p-3.5">
          <div className="flex flex-1 flex-wrap items-center gap-2.5">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search titles, headlines..."
              className="w-full sm:w-64"
            />
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 text-xs text-[var(--text-secondary)] focus:border-[var(--accent)] focus:outline-none"
            >
              <option value="all">All types</option>
              <option value="video">Video</option>
              <option value="image">Image</option>
              <option value="text">Copy only</option>
            </select>
            <select
              value={platformFilter}
              onChange={(e) => setPlatformFilter(e.target.value)}
              className="h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 text-xs text-[var(--text-secondary)] focus:border-[var(--accent)] focus:outline-none"
            >
              <option value="all">All platforms</option>
              <option value="meta">Meta</option>
              <option value="tiktok">TikTok</option>
              <option value="linkedin">LinkedIn</option>
              <option value="youtube">YouTube</option>
              <option value="google">Google</option>
            </select>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as "newest" | "score_desc" | "score_asc")}
              className="h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 text-xs text-[var(--text-secondary)] focus:border-[var(--accent)] focus:outline-none"
            >
              <option value="newest">Sort: Newest</option>
              <option value="score_desc">Sort: Highest Score</option>
              <option value="score_asc">Sort: Needs Most Work</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            {selectedIds.length === 2 && (
              <Link
                href="/app/battle"
                className="inline-flex h-9 items-center rounded-xl border border-[var(--accent-border)] bg-[var(--accent-bg)] px-3 text-xs font-medium text-[var(--accent-bright)]"
              >
                Battle 2 Selected &rarr;
              </Link>
            )}
            <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                aria-label="Grid view"
                className={`flex h-7 w-7 items-center justify-center rounded-lg ${
                  viewMode === "grid"
                    ? "bg-[var(--accent-bg)] text-[var(--accent-bright)]"
                    : "text-[var(--text-muted)]"
                }`}
              >
                <Grid className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("list")}
                aria-label="List view"
                className={`flex h-7 w-7 items-center justify-center rounded-lg ${
                  viewMode === "list"
                    ? "bg-[var(--accent-bg)] text-[var(--accent-bright)]"
                    : "text-[var(--text-muted)]"
                }`}
              >
                <List className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </GlassCard>

        {filtered.length === 0 ? (
          <EmptyState
            title="No matching creatives"
            description="Adjust your filters or upload a new image, video, or ad copy creative to analyze."
            action={<PrimaryButton onClick={() => setUploadOpen(true)}>Upload Creative</PrimaryButton>}
          />
        ) : viewMode === "grid" ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((c) => {
              const latest = latestAnalysisByCreative.get(c.id);
              const isSelected = selectedIds.includes(c.id);
              return (
                <GlassCard
                  key={c.id}
                  className="group flex flex-col overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--border-strong)]"
                >
                  {/* Thumbnail Area */}
                  <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)]">
                    {c.thumbnail_url || (c.creative_type === "image" && c.file_url) ? (
                      <img
                        src={c.thumbnail_url || c.file_url || ""}
                        alt={c.title}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-[var(--text-muted)]">
                        {c.creative_type === "video" ? (
                          <Film className="h-8 w-8 text-[var(--accent-bright)]" />
                        ) : c.creative_type === "image" ? (
                          <ImageIcon className="h-8 w-8" />
                        ) : (
                          <Type className="h-8 w-8" />
                        )}
                      </div>
                    )}

                    {/* Bulk Select Checkbox */}
                    <button
                      type="button"
                      onClick={() => toggleSelect(c.id)}
                      aria-label={`Select ${c.title}`}
                      className="absolute left-3 top-3 flex h-7 w-7 items-center justify-center rounded-lg bg-black/50 text-white backdrop-blur-md transition hover:bg-black/70"
                    >
                      {isSelected ? (
                        <CheckSquare className="h-4 w-4 text-[var(--accent-bright)]" />
                      ) : (
                        <Square className="h-4 w-4 opacity-75" />
                      )}
                    </button>

                    {/* Type Pill */}
                    <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-lg bg-black/55 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white backdrop-blur-md">
                      {c.creative_type === "video" && <Play className="h-2.5 w-2.5" />}
                      {c.platform} &bull; {c.creative_type}
                    </span>
                  </div>

                  {/* Clean Card Body */}
                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <h3 className="line-clamp-1 text-sm font-semibold text-[var(--text-primary)]">
                        {c.title}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-xs text-[var(--text-secondary)]">
                        {c.headline || "No headline attached"}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
                      <ScoreBadge score={latest?.overall_score} grade={latest?.grade} size="sm" />
                      {latest ? (
                        <Link
                          href={`/app/analyses/${latest.id}`}
                          className="text-xs font-medium text-[var(--accent-bright)] hover:underline"
                        >
                          Open Autopsy &rarr;
                        </Link>
                      ) : (
                        <button
                          type="button"
                          onClick={() => runAnalysisForCreative(c.id)}
                          className="text-xs font-medium text-[var(--accent-bright)] hover:underline"
                        >
                          Run Autopsy &rarr;
                        </button>
                      )}
                    </div>
                  </div>
                </GlassCard>
              );
            })}
          </div>
        ) : (
          <GlassCard className="divide-y divide-[var(--border-subtle)] overflow-hidden">
            {filtered.map((c) => {
              const latest = latestAnalysisByCreative.get(c.id);
              return (
                <div
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-4 p-4 transition hover:bg-[var(--bg-hover)]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <button type="button" onClick={() => toggleSelect(c.id)} className="text-[var(--text-muted)]">
                      {selectedIds.includes(c.id) ? (
                        <CheckSquare className="h-4 w-4 text-[var(--accent-bright)]" />
                      ) : (
                        <Square className="h-4 w-4" />
                      )}
                    </button>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-[var(--text-primary)]">
                        {c.title}
                      </div>
                      <div className="text-xs text-[var(--text-muted)]">
                        {c.platform.toUpperCase()} &bull; {c.creative_type} &bull; {c.cta_text || "No CTA"}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <ScoreBadge score={latest?.overall_score} grade={latest?.grade} size="sm" />
                    {latest ? (
                      <Link
                        href={`/app/analyses/${latest.id}`}
                        className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-border)] hover:text-[var(--accent-bright)]"
                      >
                        Open Report
                      </Link>
                    ) : (
                      <SecondaryButton onClick={() => runAnalysisForCreative(c.id)} className="h-8 text-xs">
                        Run Autopsy
                      </SecondaryButton>
                    )}
                  </div>
                </div>
              );
            })}
          </GlassCard>
        )}

        {/* Upload Modal */}
        <Modal
          open={uploadOpen}
          onClose={() => setUploadOpen(false)}
          title="Upload & Analyze Ad Creative"
          description="Upload an image, video (MP4/MOV), or ad copy to run an immediate 10-dimension autopsy."
        >
          {error && (
            <div className="mb-4 rounded-xl border border-[var(--error)]/30 bg-[var(--error-bg)] p-3 text-xs text-[var(--error)]">
              {error}
            </div>
          )}
          <form onSubmit={handleUploadAndAnalyze} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                Creative title
              </label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Q1 TikTok 18s Founder Hook"
                className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                  Creative type
                </label>
                <select
                  value={creativeType}
                  onChange={(e) => setCreativeType(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                >
                  <option value="image">Image</option>
                  <option value="video">Video (with Timestamps)</option>
                  <option value="text">Copy only</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                  Platform
                </label>
                <select
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                >
                  <option value="meta">Meta (Facebook / Instagram)</option>
                  <option value="tiktok">TikTok</option>
                  <option value="linkedin">LinkedIn</option>
                  <option value="youtube">YouTube</option>
                  <option value="google">Google Ads</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                Headline / Opening Hook
              </label>
              <input
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder="Why 14,200 remote workers ditched melatonin..."
                className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                Primary ad copy
              </label>
              <textarea
                rows={3}
                value={primaryText}
                onChange={(e) => setPrimaryText(e.target.value)}
                placeholder="Key outcome, proof points, and offer..."
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] p-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                  Call to Action (CTA)
                </label>
                <input
                  value={ctaText}
                  onChange={(e) => setCtaText(e.target.value)}
                  placeholder="Start 60-Day Trial"
                  className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                  Target audience
                </label>
                <input
                  value={audience}
                  onChange={(e) => setAudience(e.target.value)}
                  placeholder="SaaS CFOs, D2C founders..."
                  className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            </div>

            {creativeType !== "text" && (
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-secondary)] px-4 py-5 text-xs text-[var(--text-secondary)] transition hover:border-[var(--accent)]">
                <Upload className="h-4 w-4 text-[var(--accent-bright)]" />
                <span>{file ? file.name : `Click to attach ${creativeType} file (optional)`}</span>
                <input
                  type="file"
                  accept={creativeType === "video" ? "video/*" : "image/*"}
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                  className="hidden"
                />
              </label>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <SecondaryButton type="button" onClick={() => setUploadOpen(false)}>
                Cancel
              </SecondaryButton>
              <PrimaryButton type="submit" loading={submitting}>
                {submitting ? "Running Autopsy..." : "Upload & Run Autopsy"}
              </PrimaryButton>
            </div>
          </form>
        </Modal>
      </div>
    </AppShell>
  );
}
