"use client";

import { useState } from "react";
import { apiFetch } from "@/lib/api";

interface GoogleAuthButtonProps {
  label?: string;
  onError?: (message: string) => void;
}

export function GoogleAuthButton({
  label = "Continue with Google",
  onError,
}: GoogleAuthButtonProps) {
  const [loading, setLoading] = useState(false);

  const handleGoogleSignIn = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ authorization_url: string }>("/auth/google/start");
      window.location.href = res.authorization_url;
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Unable to start Google Sign-In.";
      onError?.(msg);
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleGoogleSignIn}
      disabled={loading}
      className="flex h-10 w-full items-center justify-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 text-sm font-medium text-[var(--text-primary)] transition-all duration-150 hover:border-[var(--border-strong)] hover:bg-[var(--bg-card)] disabled:cursor-not-allowed disabled:opacity-60"
    >
      <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="#4285F4"
          d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.44c-.28 1.48-1.12 2.73-2.38 3.57v2.96h3.85c2.25-2.07 3.58-5.12 3.58-8.77z"
        />
        <path
          fill="#34A853"
          d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.85-2.96c-1.08.72-2.45 1.16-4.08 1.16-3.14 0-5.8-2.12-6.75-4.96H1.28v3.06C3.25 21.3 7.31 24 12 24z"
        />
        <path
          fill="#FBBC05"
          d="M5.25 14.33c-.24-.72-.38-1.49-.38-2.33s.14-1.61.38-2.33V6.61H1.28A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l3.97-3.06z"
        />
        <path
          fill="#EA4335"
          d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.45-3.45C17.95 1.19 15.24 0 12 0 7.31 0 3.25 2.7 1.28 6.61l3.97 3.06C6.2 6.83 8.86 4.75 12 4.75z"
        />
      </svg>
      <span>{loading ? "Redirecting to Google..." : label}</span>
    </button>
  );
}
