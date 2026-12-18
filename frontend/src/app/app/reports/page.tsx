"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import {
  Building2,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Link2,
  Plus,
  Trash2,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import {
  DestructiveButton,
  EmptyState,
  GlassCard,
  Modal,
  PrimaryButton,
  SecondaryButton,
  StatusIndicator,
} from "@/components/ui";
import { apiFetch, getToken, type Analysis, type Creative, type ReportItem } from "@/lib/api";

export default function AgencyReportsPage() {
  const [workspaceId, setWorkspaceId] = useState("");
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [analyses, setAnalyses] = useState<Analysis[]>([]);
  const [creatives, setCreatives] = useState<Creative[]>([]);
  const [builderOpen, setBuilderOpen] = useState(false);

  // Builder form state
  const [selectedAnalysisId, setSelectedAnalysisId] = useState("");
  const [clientName, setClientName] = useState("");
  const [reportTitle, setReportTitle] = useState("");
  const [whiteLabel, setWhiteLabel] = useState(true);
  const [creating, setCreating] = useState(false);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);

  const loadData = useCallback(async (wsId: string) => {
    setWorkspaceId(wsId);
    const [rList, aList, cList] = await Promise.all([
      apiFetch<ReportItem[]>(`/reports?workspace_id=${wsId}`),
      apiFetch<Analysis[]>(`/analyses?workspace_id=${wsId}`),
      apiFetch<Creative[]>(`/creatives?workspace_id=${wsId}`),
    ]);
    setReports(rList);
    const completed = aList.filter((a) => a.status === "completed");
    setAnalyses(completed);
    setCreatives(cList);
    if (completed.length > 0 && !selectedAnalysisId) {
      setSelectedAnalysisId(completed[0].id);
    }
  }, [selectedAnalysisId]);

  const creativeMap = new Map(creatives.map((c) => [c.id, c]));

  const handleCreateReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspaceId || !selectedAnalysisId) return;
    setCreating(true);
    try {
      await apiFetch("/reports", {
        method: "POST",
        body: JSON.stringify({
          workspace_id: workspaceId,
          analysis_id: selectedAnalysisId,
          title: reportTitle.trim() || undefined,
          report_type: whiteLabel ? "agency_client" : "internal",
          agency_white_label: whiteLabel,
          client_name: clientName.trim() || undefined,
        }),
      });
      setBuilderOpen(false);
      setClientName("");
      setReportTitle("");
      await loadData(workspaceId);
    } finally {
      setCreating(false);
    }
  };

  const handleCreateShare = async (reportId: string) => {
    await apiFetch(`/reports/${reportId}/share`, { method: "POST" });
    await loadData(workspaceId);
  };

  const handleRevokeShare = async (reportId: string, shareId: string) => {
    await apiFetch(`/reports/${reportId}/shares/${shareId}`, { method: "DELETE" });
    await loadData(workspaceId);
  };

  const handleDownloadPdf = async (report: ReportItem) => {
    const token = getToken();
    const res = await fetch(`/api/v1/reports/${report.id}/download`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${report.title.toLowerCase().replace(/[^a-z0-9]+/g, "_")}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyShareUrl = (token: string) => {
    const url = `${window.location.origin}/shared/reports/${token}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedToken(token);
    setTimeout(() => setCopiedToken(null), 1800);
  };

  return (
    <AppShell onWorkspaceReady={loadData}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              Agency-Ready Client Reports
            </h1>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Produce branded white-label PDF reports and revocable client share links from any
              creative autopsy.
            </p>
          </div>
          <PrimaryButton onClick={() => setBuilderOpen(true)}>
            <Plus className="h-4 w-4" />
            Build Branded Client Report
          </PrimaryButton>
        </div>

        {reports.length === 0 ? (
          <EmptyState
            title="No client reports generated yet"
            description="Select any completed creative autopsy to produce a branded white-label PDF and shareable client link."
            action={
              <PrimaryButton onClick={() => setBuilderOpen(true)}>
                Build First Client Report
              </PrimaryButton>
            }
          />
        ) : (
          <div className="space-y-4">
            {reports.map((r) => {
              const activeShares = r.shares.filter((s) => !s.is_revoked);
              return (
                <GlassCard key={r.id} className="p-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--accent-border)] bg-[var(--accent-bg)] text-[var(--accent-bright)]">
                        <FileText className="h-5 w-5" />
                      </div>
                      <div>
                        <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                          {r.title}
                        </h2>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                          {r.client_name && (
                            <span className="inline-flex items-center gap-1 text-[var(--text-secondary)]">
                              <Building2 className="h-3.5 w-3.5" />
                              Client: {r.client_name}
                            </span>
                          )}
                          <span>&bull;</span>
                          <span>{new Date(r.created_at).toLocaleDateString()}</span>
                          {r.agency_white_label && (
                            <StatusIndicator status="success" label="White-label branded" />
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <SecondaryButton onClick={() => handleDownloadPdf(r)} className="h-9 text-xs">
                        <Download className="h-3.5 w-3.5" />
                        Download PDF
                      </SecondaryButton>
                      <PrimaryButton onClick={() => handleCreateShare(r.id)} className="h-9 text-xs">
                        <Link2 className="h-3.5 w-3.5" />
                        Create Client Link
                      </PrimaryButton>
                    </div>
                  </div>

                  {activeShares.length > 0 && (
                    <div className="mt-4 space-y-2 border-t border-[var(--border-subtle)] pt-3">
                      <div className="text-[11px] font-medium text-[var(--text-muted)]">
                        Active Shareable Client Links (private workspace data hidden)
                      </div>
                      {activeShares.map((s) => (
                        <div
                          key={s.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3.5 py-2 text-xs"
                        >
                          <Link
                            href={`/shared/reports/${s.share_token}`}
                            target="_blank"
                            className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[var(--accent-bright)] hover:underline"
                          >
                            /shared/reports/{s.share_token.slice(0, 14)}...
                            <ExternalLink className="h-3 w-3" />
                          </Link>
                          <div className="flex items-center gap-2">
                            <SecondaryButton
                              onClick={() => copyShareUrl(s.share_token)}
                              className="h-8 px-2.5 text-[11px]"
                            >
                              {copiedToken === s.share_token ? (
                                <Check className="h-3.5 w-3.5 text-[var(--success)]" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                              {copiedToken === s.share_token ? "Copied" : "Copy URL"}
                            </SecondaryButton>
                            <DestructiveButton onClick={() => handleRevokeShare(r.id, s.id)}>
                              <Trash2 className="h-3.5 w-3.5" />
                              Revoke
                            </DestructiveButton>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </GlassCard>
              );
            })}
          </div>
        )}

        <Modal
          open={builderOpen}
          onClose={() => setBuilderOpen(false)}
          title="Build Agency-Ready Client Report"
          description="Generate a branded white-label PDF and shareable link from any completed creative autopsy."
        >
          <form onSubmit={handleCreateReport} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                Select Analyzed Creative
              </label>
              <select
                required
                value={selectedAnalysisId}
                onChange={(e) => setSelectedAnalysisId(e.target.value)}
                className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              >
                {analyses.map((a) => (
                  <option key={a.id} value={a.id}>
                    {creativeMap.get(a.creative_id)?.title || a.id} ({Math.round(a.overall_score || 0)}/100)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                Client Name (shown on cover)
              </label>
              <input
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="e.g., Kinetix Sleep Co."
                className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                Custom Report Title (optional)
              </label>
              <input
                value={reportTitle}
                onChange={(e) => setReportTitle(e.target.value)}
                placeholder="e.g., Q1 Creative Performance Audit"
                className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
            <label className="flex items-center gap-2.5 text-xs text-[var(--text-secondary)]">
              <input
                type="checkbox"
                checked={whiteLabel}
                onChange={(e) => setWhiteLabel(e.target.checked)}
                className="h-4 w-4 rounded accent-[var(--accent)]"
              />
              Enable Agency White-Label Branding on PDF &amp; Client Share Page
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <SecondaryButton type="button" onClick={() => setBuilderOpen(false)}>
                Cancel
              </SecondaryButton>
              <PrimaryButton type="submit" loading={creating}>
                Generate PDF Report
              </PrimaryButton>
            </div>
          </form>
        </Modal>
      </div>
    </AppShell>
  );
}
