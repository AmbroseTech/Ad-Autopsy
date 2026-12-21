"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Microscope } from "lucide-react";
import { apiFetch, setSession } from "@/lib/api";
import { GlassCard, ThemeToggle } from "@/components/ui";

function GoogleCallbackInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const oauthError = searchParams.get("error");
    if (oauthError) {
      setError(`Google sign-in was cancelled or failed (${oauthError}).`);
      return;
    }

    const code = searchParams.get("code");
    const state = searchParams.get("state");
    if (!code || !state) {
      setError("Missing Google authorization parameters. Please try signing in again.");
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const res = await apiFetch<{
          access_token: string;
          default_workspace_id?: string | null;
        }>("/auth/google/callback", {
          method: "POST",
          body: JSON.stringify({ code, state }),
        });
        if (cancelled) return;
        setSession(res.access_token, res.default_workspace_id);
        router.replace("/app");
      } catch (err) {
        if (cancelled) return;
        setError(
          err instanceof Error
            ? err.message
            : "Unable to complete Google sign-in."
        );
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [router, searchParams]);

  return (
    <GlassCard className="w-full max-w-md p-7 text-center">
      {error ? (
        <>
          <h1 className="text-lg font-semibold text-[var(--text-primary)]">
            Google sign-in could not be completed
          </h1>
          <p className="mt-2 text-xs text-[var(--error)]">{error}</p>
          <div className="mt-5">
            <Link
              href="/login"
              className="inline-flex h-10 items-center justify-center rounded-xl bg-[var(--accent)] px-5 text-sm font-medium text-white hover:bg-[var(--accent-bright)]"
            >
              Back to Sign in
            </Link>
          </div>
        </>
      ) : (
        <>
          <h1 className="text-lg font-semibold text-[var(--text-primary)]">
            Completing Google sign-in...
          </h1>
          <p className="mt-2 text-xs text-[var(--text-secondary)]">
            Verifying your Google account and loading your AdAutopsy workspace.
          </p>
        </>
      )}
    </GlassCard>
  );
}

export default function GoogleCallbackPage() {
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

      <Suspense
        fallback={
          <GlassCard className="w-full max-w-md p-7 text-center">
            <p className="text-sm text-[var(--text-secondary)]">
              Completing Google sign-in...
            </p>
          </GlassCard>
        }
      >
        <GoogleCallbackInner />
      </Suspense>
    </div>
  );
}
