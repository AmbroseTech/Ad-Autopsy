"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Activity,
  BarChart3,
  CreditCard,
  FileText,
  FlaskConical,
  Image as ImageIcon,
  LogOut,
  Microscope,
  Sparkles,
  Swords,
} from "lucide-react";
import {
  apiFetch,
  clearSession,
  getSavedWorkspaceId,
  getToken,
  setSavedWorkspaceId,
  type Workspace,
} from "@/lib/api";

const NAV_ITEMS = [
  { href: "/app", label: "Overview", icon: Activity },
  { href: "/app/creatives", label: "Creatives", icon: ImageIcon },
  { href: "/app/battle", label: "Creative Battle", icon: Swords },
  { href: "/app/hooks", label: "Hook Lab & AI", icon: Sparkles },
  { href: "/app/performance", label: "Performance", icon: BarChart3 },
  { href: "/app/experiments", label: "Experiments", icon: FlaskConical },
  { href: "/app/reports", label: "Reports", icon: FileText },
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
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.replace("/login");
      return;
    }

    apiFetch<Workspace[]>("/workspaces")
      .then((list) => {
        setWorkspaces(list);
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

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0b0f19] text-slate-300">
        <div className="flex items-center gap-3 text-sm">
          <Microscope className="h-5 w-5 animate-pulse text-indigo-400" />
          Loading AdAutopsy workspace...
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#0b0f19] text-slate-100">
      <aside className="hidden w-64 shrink-0 border-r border-slate-800/80 bg-[#0e1424] md:flex md:flex-col">
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-800/80 px-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600/20 text-indigo-400 ring-1 ring-indigo-500/40">
            <Microscope className="h-4 w-4" />
          </div>
          <Link href="/" className="text-base font-semibold tracking-tight text-white">
            AdAutopsy
          </Link>
        </div>

        <div className="border-b border-slate-800/80 p-4">
          <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Workspace
          </label>
          <select
            value={activeWs}
            onChange={(e) => handleWorkspaceChange(e.target.value)}
            className="w-full rounded-lg border border-slate-700/80 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-100 focus:border-indigo-500 focus:outline-none"
          >
            {workspaces.map((ws) => (
              <option key={ws.id} value={ws.id}>
                {ws.name}
              </option>
            ))}
          </select>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/app"
                ? pathname === "/app"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? "bg-indigo-600/20 text-indigo-300 ring-1 ring-indigo-500/30"
                    : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-100"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-800/80 p-3">
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-400 transition hover:bg-slate-800/60 hover:text-rose-300"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between border-b border-slate-800/80 bg-[#0e1424]/70 px-6 backdrop-blur">
          <div className="flex items-center gap-3 md:hidden">
            <Microscope className="h-5 w-5 text-indigo-400" />
            <span className="font-semibold">AdAutopsy</span>
          </div>
          <div className="hidden text-xs text-slate-400 md:block">
            Evidence-backed creative intelligence &bull; Zero fabricated metrics
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/app/creatives"
              className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500"
            >
              + Analyze Creative
            </Link>
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
