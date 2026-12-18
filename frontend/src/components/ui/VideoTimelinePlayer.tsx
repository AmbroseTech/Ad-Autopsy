"use client";

import React, { useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Clock, Pause, Play, Sparkles } from "lucide-react";
import { GlassCard, StatusIndicator } from "./index";

export interface TimelineEventItem {
  timestamp: number;
  start_sec?: number;
  end_sec?: number;
  label: string;
  severity?: "critical" | "warning" | "strength" | "info";
  status?: string;
  note: string;
  recommendation?: string;
}

function fmtSec(sec: number) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, "0")}`;
}

export function VideoTimelinePlayer({
  videoUrl,
  durationFallback = 18,
  events,
  seekToSec,
}: {
  videoUrl?: string | null;
  durationFallback?: number;
  events: TimelineEventItem[];
  seekToSec?: number | null;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(durationFallback || 18);
  const [playing, setPlaying] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    if (typeof seekToSec === "number" && !Number.isNaN(seekToSec)) {
      jumpTo(seekToSec);
    }
  }, [seekToSec]);

  const jumpTo = (sec: number, idx?: number) => {
    setCurrentTime(sec);
    if (typeof idx === "number") setActiveIdx(idx);
    if (videoRef.current) {
      videoRef.current.currentTime = sec;
      videoRef.current.play().catch(() => {});
      setPlaying(true);
    }
  };

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (videoRef.current.paused) {
      videoRef.current.play().catch(() => {});
      setPlaying(true);
    } else {
      videoRef.current.pause();
      setPlaying(false);
    }
  };

  const safeDuration = Math.max(duration, 1);

  return (
    <div className="space-y-4">
      <div className="relative overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[#070A10]">
        {videoUrl ? (
          <video
            ref={videoRef}
            src={videoUrl}
            controls
            playsInline
            onLoadedMetadata={(e) => {
              const d = e.currentTarget.duration;
              if (d && Number.isFinite(d)) setDuration(d);
            }}
            onTimeUpdate={(e) => {
              const t = e.currentTarget.currentTime;
              setCurrentTime(t);
              const found = events.findIndex((ev) => {
                const start = ev.start_sec ?? ev.timestamp;
                const end = ev.end_sec ?? start + 3;
                return t >= start && t <= end;
              });
              if (found >= 0) setActiveIdx(found);
            }}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            className="mx-auto max-h-[420px] w-full object-contain"
          />
        ) : (
          <div className="flex h-64 flex-col items-center justify-center gap-2 p-6 text-center text-xs text-[var(--text-secondary)]">
            <Clock className="h-7 w-7 text-[var(--accent-bright)]" />
            <p className="font-medium text-[var(--text-primary)]">
              Interactive Video Timeline Ready ({fmtSec(safeDuration)})
            </p>
            <p className="max-w-xs text-[var(--text-muted)]">
              Click any timestamped moment below to inspect the exact retention window and fix.
            </p>
          </div>
        )}
      </div>

      {/* Visual Scrubbing Timeline with Weak-Moment Markers */}
      <GlassCard solid className="p-4">
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            {videoUrl && (
              <button
                type="button"
                onClick={togglePlay}
                className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--accent)] text-white transition hover:bg-[var(--accent-bright)]"
                aria-label={playing ? "Pause video" : "Play video"}
              >
                {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              </button>
            )}
            <span className="font-semibold text-[var(--text-primary)]">
              Timestamped Moment Autopsy
            </span>
          </div>
          <span className="font-mono text-[11px] text-[var(--text-secondary)] tabular-nums">
            {fmtSec(currentTime)} / {fmtSec(safeDuration)}
          </span>
        </div>

        {/* Segmented Timeline Track */}
        <div className="relative mt-3 h-10 w-full overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]">
          {events.map((ev, idx) => {
            const start = ev.start_sec ?? ev.timestamp;
            const end = ev.end_sec ?? Math.min(safeDuration, start + 3.5);
            const leftPct = Math.min(96, (start / safeDuration) * 100);
            const widthPct = Math.max(8, ((end - start) / safeDuration) * 100);
            const sev = ev.severity || (ev.status === "attention_critical" ? "critical" : "info");
            const bgClass =
              sev === "critical"
                ? "bg-[var(--error)]/30 border-[var(--error)]/60 hover:bg-[var(--error)]/45"
                : sev === "warning"
                  ? "bg-[var(--warning)]/25 border-[var(--warning)]/60 hover:bg-[var(--warning)]/40"
                  : sev === "strength"
                    ? "bg-[var(--success)]/25 border-[var(--success)]/50 hover:bg-[var(--success)]/35"
                    : "bg-[var(--info)]/25 border-[var(--info)]/50 hover:bg-[var(--info)]/35";

            return (
              <button
                key={idx}
                type="button"
                onClick={() => jumpTo(start, idx)}
                style={{ left: `${leftPct}%`, width: `${Math.min(100 - leftPct, widthPct)}%` }}
                title={`${ev.label} (${fmtSec(start)}–${fmtSec(end)})`}
                className={`absolute inset-y-1 flex items-center justify-center rounded-lg border px-1.5 text-[10px] font-semibold text-[var(--text-primary)] transition ${bgClass} ${
                  activeIdx === idx ? "ring-2 ring-[var(--accent)]" : ""
                }`}
              >
                <span className="truncate tabular-nums">{fmtSec(start)}</span>
              </button>
            );
          })}
          {/* Playhead */}
          <div
            style={{ left: `${Math.min(100, (currentTime / safeDuration) * 100)}%` }}
            className="pointer-events-none absolute inset-y-0 w-0.5 bg-[var(--accent)] shadow-[0_0_8px_var(--accent)]"
          />
        </div>

        {/* Clickable Timestamp Cards */}
        <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
          {events.map((ev, idx) => {
            const start = ev.start_sec ?? ev.timestamp;
            const end = ev.end_sec ?? Math.min(safeDuration, start + 3);
            const sev = ev.severity || (ev.status === "attention_critical" ? "critical" : "info");
            const tone =
              sev === "critical"
                ? "error"
                : sev === "warning"
                  ? "warning"
                  : sev === "strength"
                    ? "success"
                    : "info";
            const isSelected = activeIdx === idx;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => jumpTo(start, idx)}
                className={`rounded-xl border p-3 text-left transition-all duration-150 ${
                  isSelected
                    ? "border-[var(--accent-border)] bg-[var(--accent-bg)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-secondary)] hover:border-[var(--border-strong)]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                    {sev === "critical" ? (
                      <AlertTriangle className="h-3.5 w-3.5 text-[var(--error)]" />
                    ) : sev === "strength" ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-[var(--success)]" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5 text-[var(--warning)]" />
                    )}
                    <span className="font-mono tabular-nums text-[var(--accent-bright)]">
                      {fmtSec(start)}–{fmtSec(end)}
                    </span>
                  </span>
                  <StatusIndicator status={tone} label={sev} />
                </div>
                <div className="mt-1.5 text-xs font-medium text-[var(--text-primary)]">
                  {ev.label}
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                  {ev.note}
                </p>
                {ev.recommendation && (
                  <p className="mt-1.5 text-[11px] font-medium text-[var(--accent-bright)]">
                    Fix: {ev.recommendation}
                  </p>
                )}
              </button>
            );
          })}
        </div>
      </GlassCard>
    </div>
  );
}
