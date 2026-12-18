"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Activity,
  BarChart3,
  Bell,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  FileText,
  FlaskConical,
  Image as ImageIcon,
  LogOut,
  Menu,
  Microscope,
  Plus,
  Sparkles,
  Swords,
  X,
} from "lucide-react";
import {
  apiFetch,
  clearSession,
  getSavedWorkspaceId,
  getToken,
  setSavedWorkspaceId,
  type User,
  type Workspace,
} from "@/lib/api";
import {
  SearchInput,
  ThemeToggle,
  WorkspaceSwitcher,
} from "@/components/ui";

const NAV_ITEMS = [
  { href: "/app", label: "Overview", icon: Activity },
  { href: "/app/creatives", label: "Creative Library", icon: ImageIcon },
  { href: "/app/battle", label: "Creative Battle", icon: Swords },
  { href: "/app/hooks", label: "Hook Lab & AI", icon: Sparkles },
  { href: "/app/performance", label: "Campaign Results", icon: BarChart3 },
  { href: "/app/experiments", label: "Experiments", icon: FlaskConical },
  { href: "/app/reports", label: "Agency Reports", icon: FileText },
  { href: "/app/billing", label: "Plan & Billing", icon: CreditCard },
];

export function AppShell({
  children,
  onWorkspaceReady,
}: {
  children: React.ReactNode;
  onWorkspaceReady?: (workspaceId: string) => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [activeWs, setActiveWs] = useState<string>("");
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState("");
  const [notifOpen, setNotifOpen] = useState(false);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.replace("/login");
      return;
    }

    Promise.all([apiFetch<Workspace[]>("/workspaces"), apiFetch<User>("/auth/me")])
      .then(([list, me]) => {
        setWorkspaces(list);
        setUser(me);
        const saved = getSavedWorkspaceId();
        const chosen = list.find((w) => w.id === saved)?.id || list[0]?.id || "";
        if (chosen) {
          setActiveWs(chosen);
          setSavedWorkspaceId(chosen);
          onWorkspaceReady?.(chosen);
        }
      })
      .catch(() => {
        clearSession();
        router.replace("/login");
      })
      .finally(() => setLoading(false));
  }, [router]);

  const handleWorkspaceChange = (id: string) => {
    setActiveWs(id);
    setSavedWorkspaceId(id);
    onWorkspaceReady?.(id);
  };

  const handleLogout = () => {
    clearSession();
    router.push("/login");
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickQuery.trim()) return;
    router.push(`/app/creatives?q=${encodeURIComponent(quickQuery.trim())}`);
  };

  if (loading) {
    return (
      <div className="adautopsy-canvas flex min-h-screen items-center justify-center">
        <div className="glass-card flex items-center gap-3 rounded-2xl px-5 py-3.5 text-sm text-[var(--text-secondary)]">
          <Microscope className="h-4 w-4 animate-pulse text-[var(--accent)]" />
          <span>Loading AdAutopsy workspace...</span>
        </div>
      </div>
    );
  }

  const initials =
    user?.full_name
      ?.split(" ")
      .map((p) => p[0])
      .slice(0, 2)
      .join("")
      .toUpperCase() || "AD";

  const sidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col">
      {/* Brand header */}
      <div className="flex h-16 items-center justify-between border-b border-[var(--border-glass)] px-4">
        <Link href="/" className="flex items-center gap-2.5 overflow-hidden">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--accent-border)] bg-[var(--accent-bg)] text-[var(--accent-bright)]">
            <Microscope className="h-4 w-4" />
          </div>
          {(!collapsed || isMobile) && (
            <span className="truncate text-[15px] font-semibold tracking-tight text-[var(--text-primary)]">
              AdAutopsy
            </span>
          )}
        </Link>
        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        )}
      </div>

      {/* Workspace Selector */}
      {(!collapsed || isMobile) && (
        <div className="border-b border-[var(--border-glass)] px-3.5 py-3.5">
          <div className="mb-1.5 text-[11px] font-medium text-[var(--text-muted)]">Workspace</div>
          <WorkspaceSwitcher
            workspaces={workspaces}
            activeId={activeWs}
            onChange={handleWorkspaceChange}
          />
        </div>
      )}

      {/* Navigation */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-2.5 py-3" aria-label="Primary navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/app" ? pathname === "/app" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => isMobile && setMobileOpen(false)}
              title={collapsed && !isMobile ? item.label : undefined}
              className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-all duration-150 ${
                active
                  ? "glass-tab-active"
                  : "border border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              }`}
            >
              {active && (
                <span className="absolute left-0 top-2 bottom-2 w-0.5 rounded-r-full bg-[var(--accent)]" />
              )}
              <Icon className="h-4 w-4 shrink-0" />
              {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      {/* Footer / Profile Sign out */}
      <div className="border-t border-[var(--border-glass)] p-3">
        {(!collapsed || isMobile) && user && (
          <div className="mb-2 flex items-center gap-2.5 rounded-xl bg-[var(--bg-hover)] px-2.5 py-2">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-bg)] text-[11px] font-semibold text-[var(--accent-bright)]">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-medium text-[var(--text-primary)]">
                {user.full_name}
              </div>
              <div className="truncate text-[10px] text-[var(--text-muted)]">{user.email}</div>
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={handleLogout}
          title={collapsed && !isMobile ? "Sign out" : undefined}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium text-[var(--text-secondary)] transition hover:bg-[var(--error-bg)] hover:text-[var(--error)]"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {(!collapsed || isMobile) && <span>Sign out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="adautopsy-canvas flex min-h-screen text-[var(--text-primary)]">
      {/* Desktop Glass Sidebar */}
      <aside
        className={`glass-sidebar sticky top-0 hidden h-screen shrink-0 transition-all duration-200 md:block ${
          collapsed ? "w-[70px]" : "w-64"
        }`}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile Glass Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="glass-sidebar relative z-10 h-full w-72 max-w-[85vw]">
            {sidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Floating Transparent Glass Top Navbar */}
        <header className="glass-navbar sticky top-0 z-30 flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] md:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <form onSubmit={handleSearchSubmit} className="hidden w-64 sm:block lg:w-80">
              <SearchInput
                value={quickQuery}
                onChange={setQuickQuery}
                placeholder="Search creatives, platforms, headlines..."
              />
            </form>
          </div>

          <div className="flex items-center gap-2.5">
            <ThemeToggle />

            {/* Notifications popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label="Notifications"
                className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] text-[var(--text-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
              >
                <Bell className="h-4 w-4" />
                <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
              </button>
              {notifOpen && (
                <div className="surface-card absolute right-0 mt-2 w-72 rounded-2xl p-4 shadow-[var(--shadow-float)]">
                  <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-primary)]">
                    <span>Workspace Updates</span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="mt-3 space-y-2.5 text-xs text-[var(--text-secondary)]">
                    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-2.5">
                      <div className="font-medium text-[var(--text-primary)]">
                        Video Timestamp Autopsy Ready
                      </div>
                      <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                        Scrub weak moments in your 18s TikTok vertical video creative.
                      </p>
                    </div>
                    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-2.5">
                      <div className="font-medium text-[var(--text-primary)]">
                        Real Campaign Correlation Live
                      </div>
                      <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                        Ad Health Scores are now matched against imported CSV metrics.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <Link
              href="/app/creatives"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3.5 text-xs font-semibold text-white shadow-[0_6px_18px_rgba(255,120,73,0.28)] transition hover:bg-[var(--accent-bright)]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Analyze New Ad</span>
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
