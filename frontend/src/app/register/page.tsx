"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Microscope } from "lucide-react";
import { apiFetch, setSession } from "@/lib/api";
import { GlassCard, PrimaryButton, ThemeToggle } from "@/components/ui";
import { GoogleAuthButton } from "@/components/ui/GoogleAuthButton";

export default function RegisterPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [workspaceName, setWorkspaceName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{
        access_token: string;
        default_workspace_id?: string | null;
      }>("/auth/register", {
        method: "POST",
        body: JSON.stringify({
          full_name: fullName,
          workspace_name: workspaceName || `${fullName}'s Workspace`,
          email,
          password,
        }),
      });
      setSession(res.access_token, res.default_workspace_id);
      router.push("/app");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="adautopsy-canvas flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="absolute right-6 top-6">
        <ThemeToggle />
      </div>

      <Link href="/" className="mb-8 flex items-center gap-2.5">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--accent-border)] bg-[var(--accent-bg)] text-[var(--accent-bright)]">
          <Microscope className="h-5 w-5" />
        </div>
        <span className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
          AdAutopsy
        </span>
      </Link>

      <GlassCard className="w-full max-w-md p-7">
        <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
          Create your workspace
        </h1>
        <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
          Start with 10 free creative autopsies every month. Upgrade anytime.
        </p>

        {error && (
          <div className="mt-4 rounded-xl border border-[var(--error)]/30 bg-[var(--error-bg)] px-3.5 py-2.5 text-xs text-[var(--error)]">
            {error}
          </div>
        )}

        <div className="mt-5">
          <GoogleAuthButton label="Sign up with Google" onError={setError} />
        </div>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-[var(--border-subtle)]" />
          <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
            or register with email
          </span>
          <div className="h-px flex-1 bg-[var(--border-subtle)]" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              Full name
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Alex Rivera"
              className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              Workspace or agency name
            </label>
            <input
              type="text"
              value={workspaceName}
              onChange={(e) => setWorkspaceName(e.target.value)}
              placeholder="Northstar Growth Studio"
              className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              Work email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="alex@studio.io"
              className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              Password (min 8 chars)
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          <PrimaryButton type="submit" loading={loading} className="w-full">
            {loading ? "Creating workspace..." : "Create free workspace"}
          </PrimaryButton>
        </form>

        <p className="mt-5 text-center text-xs text-[var(--text-secondary)]">
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-[var(--accent-bright)] hover:underline">
            Sign in
          </Link>
        </p>
      </GlassCard>
    </div>
  );
}
