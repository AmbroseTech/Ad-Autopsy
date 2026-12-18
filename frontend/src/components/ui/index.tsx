"use client";

import React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Info,
  Monitor,
  Moon,
  Search,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import { useTheme, type ThemeMode } from "./ThemeProvider";
import { formatCategoryLabel, type FindingItem, type Workspace } from "@/lib/api";

/* ---------- Surfaces ---------- */
export function GlassCard({
  children,
  className = "",
  solid = false,
}: {
  children: React.ReactNode;
  className?: string;
  solid?: boolean;
}) {
  return (
    <div
      className={`${solid ? "surface-card" : "glass-card"} rounded-2xl transition-colors duration-200 ${className}`}
    >
      {children}
    </div>
  );
}

/* ---------- Buttons ---------- */
export function PrimaryButton({
  children,
  className = "",
  loading = false,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean }) {
  return (
    <button
      {...props}
      disabled={props.disabled || loading}
      className={`inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 text-sm font-medium text-white shadow-[0_6px_20px_rgba(255,120,73,0.28)] transition-all duration-200 hover:bg-[var(--accent-bright)] active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-55 ${className}`}
    >
      {loading && (
        <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
      )}
      {children}
    </button>
  );
}

export function SecondaryButton({
  children,
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={`inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-transparent px-4 text-sm font-medium text-[var(--text-primary)] transition-all duration-200 hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)] active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    >
      {children}
    </button>
  );
}

export function GhostButton({
  children,
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-medium text-[var(--text-secondary)] transition-colors duration-150 hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] disabled:opacity-50 ${className}`}
    >
      {children}
    </button>
  );
}

export function DestructiveButton({
  children,
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-[var(--error)]/30 bg-[var(--error-bg)] px-3.5 text-xs font-medium text-[var(--error)] transition-colors duration-150 hover:bg-[var(--error)]/20 disabled:opacity-50 ${className}`}
    >
      {children}
    </button>
  );
}

/* ---------- Transparent Glass Tabs ---------- */
export interface TabItem {
  id: string;
  label: string;
  count?: number;
  icon?: React.ReactNode;
}

export function GlassTabBar({
  tabs,
  activeId,
  onChange,
  variant = "pill",
}: {
  tabs: TabItem[];
  activeId: string;
  onChange: (id: string) => void;
  variant?: "pill" | "underline";
}) {
  if (variant === "underline") {
    return (
      <div
        role="tablist"
        className="flex items-center gap-1 overflow-x-auto border-b border-[var(--border-subtle)]"
      >
        {tabs.map((tab) => {
          const active = tab.id === activeId;
          return (
            <button
              key={tab.id}
              role="tab"
              aria-selected={active}
              onClick={() => onChange(tab.id)}
              className={`relative flex shrink-0 items-center gap-2 px-3.5 py-2.5 text-sm font-medium transition-colors duration-150 ${
                active
                  ? "text-[var(--accent-bright)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {typeof tab.count === "number" && (
                <span className="rounded-md bg-[var(--bg-hover)] px-1.5 py-0.5 text-[11px] tabular-nums">
                  {tab.count}
                </span>
              )}
              {active && (
                <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-[var(--accent)]" />
              )}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      role="tablist"
      className="inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-glass)] p-1 backdrop-blur-md"
    >
      {tabs.map((tab) => {
        const active = tab.id === activeId;
        return (
          <button
            key={tab.id}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-all duration-150 ${
              active
                ? "glass-tab-active"
                : "border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
            {typeof tab.count === "number" && (
              <span className="rounded-md bg-black/10 px-1.5 py-0.5 text-[10px] tabular-nums dark:bg-white/10">
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* ---------- Metric Card ---------- */
export function MetricCard({
  label,
  value,
  sublabel,
  icon,
  tone = "neutral",
}: {
  label: string;
  value: string | number;
  sublabel?: string;
  icon?: React.ReactNode;
  tone?: "neutral" | "accent" | "success" | "warning" | "error";
}) {
  const toneColors: Record<string, string> = {
    neutral: "text-[var(--text-primary)]",
    accent: "text-[var(--accent-bright)]",
    success: "text-[var(--success)]",
    warning: "text-[var(--warning)]",
    error: "text-[var(--error)]",
  };
  return (
    <GlassCard className="p-5 hover:border-[var(--border-strong)]">
      <div className="flex items-start justify-between gap-3">
        <span className="text-xs font-medium text-[var(--text-secondary)]">{label}</span>
        {icon && (
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-hover)] text-[var(--text-secondary)]">
            {icon}
          </span>
        )}
      </div>
      <div className={`mt-3 text-2xl font-semibold tracking-tight tabular-nums ${toneColors[tone]}`}>
        {value}
      </div>
      {sublabel && <p className="mt-1 text-xs text-[var(--text-muted)]">{sublabel}</p>}
    </GlassCard>
  );
}

/* ---------- Score Badge & Status Indicator ---------- */
export function ScoreBadge({
  score,
  grade,
  size = "md",
}: {
  score: number | null | undefined;
  grade?: string | null;
  size?: "sm" | "md" | "lg";
}) {
  if (score === null || score === undefined) {
    return (
      <span className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] px-2 py-0.5 text-xs text-[var(--text-muted)]">
        Pending
      </span>
    );
  }
  const colorStyle =
    score >= 80
      ? "border-[var(--success)]/30 bg-[var(--success-bg)] text-[var(--success)]"
      : score >= 62
        ? "border-[var(--warning)]/30 bg-[var(--warning-bg)] text-[var(--warning)]"
        : "border-[var(--error)]/30 bg-[var(--error-bg)] text-[var(--error)]";

  const sizeClass =
    size === "lg"
      ? "px-3.5 py-1.5 text-base font-semibold"
      : size === "sm"
        ? "px-2 py-0.5 text-[11px] font-medium"
        : "px-2.5 py-1 text-xs font-semibold";

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-lg border tabular-nums ${colorStyle} ${sizeClass}`}>
      <span>{Math.round(score)}/100</span>
      {grade && <span className="opacity-80">&bull; {grade}</span>}
    </span>
  );
}

export function StatusIndicator({
  status,
  label,
}: {
  status: "success" | "warning" | "error" | "info" | "neutral";
  label: string;
}) {
  const styles: Record<string, string> = {
    success: "bg-[var(--success-bg)] text-[var(--success)] border-[var(--success)]/25",
    warning: "bg-[var(--warning-bg)] text-[var(--warning)] border-[var(--warning)]/25",
    error: "bg-[var(--error-bg)] text-[var(--error)] border-[var(--error)]/25",
    info: "bg-[var(--info-bg)] text-[var(--info)] border-[var(--info)]/25",
    neutral: "bg-[var(--bg-hover)] text-[var(--text-secondary)] border-[var(--border-subtle)]",
  };
  const dotColors: Record<string, string> = {
    success: "bg-[var(--success)]",
    warning: "bg-[var(--warning)]",
    error: "bg-[var(--error)]",
    info: "bg-[var(--info)]",
    neutral: "bg-[var(--text-muted)]",
  };
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${styles[status]}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dotColors[status]}`} />
      {label}
    </span>
  );
}

/* ---------- Finding Card ---------- */
export function FindingCard({
  finding,
  onJumpTimestamp,
}: {
  finding: FindingItem;
  onJumpTimestamp?: (sec: number) => void;
}) {
  const severityTone =
    finding.severity === "high" || finding.severity === "critical"
      ? "error"
      : finding.severity === "medium"
        ? "warning"
        : "info";

  return (
    <GlassCard solid className="p-5 transition-all duration-150 hover:border-[var(--border-strong)]">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <span className="mt-0.5">
            {severityTone === "error" ? (
              <AlertTriangle className="h-4 w-4 text-[var(--error)]" />
            ) : severityTone === "warning" ? (
              <Info className="h-4 w-4 text-[var(--warning)]" />
            ) : (
              <CheckCircle2 className="h-4 w-4 text-[var(--info)]" />
            )}
          </span>
          <div>
            <h4 className="text-sm font-semibold text-[var(--text-primary)]">{finding.title}</h4>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)]">
              <span>{finding.location}</span>
              <span>&bull;</span>
              <span>{formatCategoryLabel(finding.category)}</span>
              <span>&bull;</span>
              <span className="tabular-nums">{Math.round(finding.confidence * 100)}% confidence</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {typeof finding.timestamp_seconds === "number" && onJumpTimestamp && (
            <button
              type="button"
              onClick={() => onJumpTimestamp(finding.timestamp_seconds!)}
              className="rounded-lg border border-[var(--accent-border)] bg-[var(--accent-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--accent-bright)] tabular-nums transition hover:brightness-110"
            >
              Jump to {finding.timestamp_seconds.toFixed(1)}s
            </button>
          )}
          <StatusIndicator status={severityTone} label={finding.severity} />
        </div>
      </div>

      <div className="mt-4 grid gap-3 text-xs sm:grid-cols-2">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3">
          <div className="font-medium text-[var(--text-secondary)]">Evidence Observed</div>
          <p className="mt-1 leading-relaxed text-[var(--text-primary)]">{finding.observation}</p>
        </div>
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3">
          <div className="font-medium text-[var(--text-secondary)]">Recommended Action</div>
          <p className="mt-1 leading-relaxed text-[var(--text-primary)]">{finding.recommendation}</p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
        <span>Why it matters: {finding.why_it_matters}</span>
        <span className="font-medium text-[var(--accent-bright)]">
          Measure: {finding.metric_to_measure}
        </span>
      </div>
    </GlassCard>
  );
}

/* ---------- Search Input ---------- */
export function SearchInput({
  value,
  onChange,
  placeholder = "Search...",
  className = "",
}: {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={`relative ${className}`}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] pl-9 pr-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors focus:border-[var(--accent)] focus:outline-none"
      />
    </div>
  );
}

/* ---------- Workspace Switcher ---------- */
export function WorkspaceSwitcher({
  workspaces,
  activeId,
  onChange,
}: {
  workspaces: Workspace[];
  activeId: string;
  onChange: (id: string) => void;
}) {
  return (
    <div className="relative">
      <select
        aria-label="Workspace selector"
        value={activeId}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 w-full appearance-none rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] pl-3 pr-8 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] focus:border-[var(--accent)] focus:outline-none"
      >
        {workspaces.map((ws) => (
          <option key={ws.id} value={ws.id}>
            {ws.name}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
    </div>
  );
}

/* ---------- Theme Toggle (Dark / Light / System) ---------- */
export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const options: { id: ThemeMode; icon: React.ReactNode; title: string }[] = [
    { id: "dark", icon: <Moon className="h-3.5 w-3.5" />, title: "Dark theme" },
    { id: "light", icon: <Sun className="h-3.5 w-3.5" />, title: "Light theme" },
    { id: "system", icon: <Monitor className="h-3.5 w-3.5" />, title: "System theme" },
  ];

  return (
    <div
      role="group"
      aria-label="Theme switcher"
      className="inline-flex items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] p-0.5"
    >
      {options.map((opt) => {
        const active = theme === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            title={opt.title}
            aria-label={opt.title}
            aria-pressed={active}
            onClick={() => setTheme(opt.id)}
            className={`flex h-7 w-7 items-center justify-center rounded-lg transition-all duration-150 ${
              active
                ? "bg-[var(--accent-bg)] text-[var(--accent-bright)] shadow-xs"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            {opt.icon}
          </button>
        );
      })}
    </div>
  );
}

/* ---------- Modal ---------- */
export function Modal({
  open,
  onClose,
  title,
  description,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div className="surface-card max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl p-6 shadow-[var(--shadow-float)]">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-[var(--text-primary)]">{title}</h3>
            {description && (
              <p className="mt-1 text-xs text-[var(--text-secondary)]">{description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-5">{children}</div>
      </div>
    </div>
  );
}

/* ---------- Empty State ---------- */
export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <GlassCard className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-bg)] text-[var(--accent-bright)]">
        <Sparkles className="h-5 w-5" />
      </div>
      <h3 className="mt-4 text-sm font-semibold text-[var(--text-primary)]">{title}</h3>
      <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[var(--text-secondary)]">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </GlassCard>
  );
}
