"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Microscope } from "lucide-react";

interface SharedPayload {
  title: string;
  client_name?: string | null;
  agency_white_label: boolean;
  data: {
    brand_header: string;
    creative_title: string;
    platform: string;
    overall_score: number;
    grade: string;
    confidence: number;
    summary: string;
    data_notice: string;
    scores: Array<{ dimension: string; label: string; score: number; rationale: string }>;
    findings: Array<{
      title: string;
      severity: string;
      category: string;
      observation: string;
      recommendation: string;
    }>;
  };
}

export default function SharedReportPage() {
  const params = useParams<{ token: string }>();
  const [report, setReport] = useState<SharedPayload | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!params.token) return;
    fetch(`/api/v1/public/reports/${params.token}`)
      .then(async (res) => {
        if (!res.ok) throw new Error("This shared report link is invalid or has been revoked.");
        return res.json();
      })
      .then(setReport)
      .catch((err) => setError(err.message));
  }, [params.token]);

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0b0f19] p-6 text-center text-sm text-rose-300">
        {error}
      </div>
    );
  }

  if (!report) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0b0f19] text-sm text-slate-400">
        Loading shared report...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0b0f19] px-6 py-12 text-slate-100">
      <div className="mx-auto max-w-4xl space-y-6 rounded-2xl border border-slate-800 bg-[#111827] p-8">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-indigo-300">
            <Microscope className="h-4 w-4" />
            {report.data.brand_header}
          </div>
          {report.client_name && (
            <span className="text-xs text-slate-400">Prepared for {report.client_name}</span>
          )}
        </div>

        <div>
          <h1 className="text-2xl font-bold text-white">{report.title}</h1>
          <p className="mt-2 text-sm text-slate-300">{report.data.summary}</p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {report.data.scores.map((s) => (
            <div key={s.dimension} className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
              <div className="text-[11px] text-slate-400">{s.label}</div>
              <div className="mt-1 text-xl font-bold text-white">{s.score}</div>
            </div>
          ))}
        </div>

        <div className="space-y-3">
          <h2 className="text-base font-bold text-white">Key Findings</h2>
          {report.data.findings.map((f, idx) => (
            <div key={idx} className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-xs">
              <div className="font-semibold text-white">
                [{f.severity.toUpperCase()}] {f.title}
              </div>
              <p className="mt-1 text-slate-400">{f.observation}</p>
              <p className="mt-1 text-indigo-300">Action: {f.recommendation}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
