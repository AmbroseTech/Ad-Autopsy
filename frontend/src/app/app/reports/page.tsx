"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { ExternalLink, FileDown, Share2, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { apiFetch, getToken, type ReportItem } from "@/lib/api";

export default function ReportsPage() {
  const [workspaceId, setWorkspaceId] = useState("");
  const [reports, setReports] = useState<ReportItem[]>([]);

  const load = useCallback(async (wsId: string) => {
    setWorkspaceId(wsId);
    const list = await apiFetch<ReportItem[]>(`/reports?workspace_id=${wsId}`);
    setReports(list);
  }, []);

  const createShare = async (reportId: string) => {
    await apiFetch(`/reports/${reportId}/share`, { method: "POST" });
    if (workspaceId) await load(workspaceId);
  };

  const revokeShare = async (reportId: string, shareId: string) => {
    await apiFetch(`/reports/${reportId}/shares/${shareId}`, { method: "DELETE" });
    if (workspaceId) await load(workspaceId);
  };

  const downloadPdf = async (report: ReportItem) => {
    const token = getToken();
    const res = await fetch(`/api/v1/reports/${report.id}/download`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${report.title.slice(0, 32).replace(/\s+/g, "_")}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AppShell onWorkspaceReady={load}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-white">Reports &amp; Agency Sharing</h1>
          <p className="mt-1 text-sm text-slate-400">
            Download branded executive PDFs and manage revocable public client links.
          </p>
        </div>

        <div className="space-y-4">
          {reports.map((rep) => {
            const activeShares = rep.shares.filter((s) => !s.is_revoked);
            return (
              <div key={rep.id} className="rounded-2xl border border-slate-800 bg-[#111827] p-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="text-base font-semibold text-white">{rep.title}</h2>
                    <div className="mt-1 text-xs text-slate-400">
                      {rep.agency_white_label ? "White-Label Agency Report" : "Standard Report"}
                      {rep.client_name ? ` • Client: ${rep.client_name}` : ""}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => downloadPdf(rep)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-slate-500"
                    >
                      <FileDown className="h-3.5 w-3.5" />
                      Download PDF
                    </button>
                    <button
                      onClick={() => createShare(rep.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      Create Share Link
                    </button>
                  </div>
                </div>

                {activeShares.length > 0 && (
                  <div className="mt-4 space-y-2 border-t border-slate-800 pt-3">
                    {activeShares.map((sh) => (
                      <div
                        key={sh.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-900/70 px-3 py-2 text-xs"
                      >
                        <Link
                          href={`/shared/reports/${sh.share_token}`}
                          className="inline-flex items-center gap-1.5 font-mono text-indigo-300 hover:underline"
                        >
                          /shared/reports/{sh.share_token}
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                        <button
                          onClick={() => revokeShare(rep.id, sh.id)}
                          className="inline-flex items-center gap-1 text-rose-400 hover:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Revoke
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
}
