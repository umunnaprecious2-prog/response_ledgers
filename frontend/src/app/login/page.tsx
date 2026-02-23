"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { useAuth } from "@/providers/AuthProvider";
import { authService } from "@/services/authService";

const C = {
  bg: "#0B0E1A",
  bgCard: "#131929",
  border: "#1E2D42",
  borderLight: "#243147",
  green: "#00D48C",
  textPrimary: "#F1F5F9",
  textSecondary: "#94A3B8",
  textMuted: "#64748B",
};

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [focused, setFocused] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const router = useRouter();

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!email.trim()) { setError("Email is required"); return; }
    setLoading(true);
    try {
      const res = await authService.login({ email: email.trim() });
      login(res.user_email, res.access_token);
      router.push("/dashboard");
    } catch {
      setError("Authentication failed. Ensure the backend is running and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4"
      style={{ background: C.bg, fontFamily: "Inter, sans-serif" }}>
      <div className="pointer-events-none absolute inset-0"
        style={{ background: "radial-gradient(ellipse 60% 40% at 50% 0%, #00D48C14 0%, transparent 65%)" }} />
      <div className="relative w-full max-w-sm">
        <div className="mb-8 text-center">
          <Link href="/" className="inline-flex items-center gap-1.5 text-sm"
            style={{ color: C.textMuted }}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M10 4L6 8l4 4" stroke="currentColor" strokeWidth="1.6"
                strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Back to home
          </Link>
        </div>
        <div className="rounded-2xl p-8"
          style={{ background: C.bgCard, border: "1px solid #1E2D42" }}>
          <div className="mb-8 flex flex-col items-center text-center">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl"
              style={{ background: C.green }}>
              <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
                <path d="M11 2L20 7V15L11 20L2 15V7L11 2Z" fill="#061510" />
              </svg>
            </div>
            <h1 className="text-2xl font-bold" style={{ color: C.textPrimary }}>Welcome back</h1>
            <p className="mt-1.5 text-sm" style={{ color: C.textSecondary }}>Sign in to Response Ledger</p>
          </div>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-medium"
                style={{ color: C.textSecondary }}>
                Email address
              </label>
              <input
                id="email"
                type="email"
                autoFocus
                autoComplete="email"
                placeholder="you@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                className="w-full rounded-xl px-4 py-2.5 text-sm outline-none transition-all"
                style={{
                  background: "#0B0E1A",
                  border: `1px solid ${error ? "#EF4444" : focused ? C.green : C.borderLight}`,
                  color: C.textPrimary,
                  boxShadow: focused && !error ? "0 0 0 3px #00D48C18" : "none",
                }}
              />
              {error && (
                <p className="mt-1.5 flex items-center gap-1.5 text-xs" style={{ color: "#F87171" }}>
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                    <circle cx="6" cy="6" r="5" stroke="#F87171" strokeWidth="1.2" />
                    <path d="M6 4v2.5M6 8v.5" stroke="#F87171" strokeWidth="1.2" strokeLinecap="round" />
                  </svg>
                  {error}
                </p>
              )}
            </div>
            <button
              type="submit"
              disabled={loading}
              className="mt-1 flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition-opacity disabled:opacity-60"
              style={{ background: C.green, color: "#061510" }}>
              {loading ? (
                <>
                  <svg className="animate-spin" width="14" height="14" viewBox="0 0 14 14" fill="none">
                    <circle cx="7" cy="7" r="5.5" stroke="#06151060" strokeWidth="2" />
                    <path d="M7 1.5A5.5 5.5 0 0112.5 7" stroke="#061510" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                  Signing in…
                </>
              ) : "Sign In"}
            </button>
          </form>
          <p className="mt-6 text-center text-xs" style={{ color: C.textMuted }}>
            Access restricted to authorized agents
          </p>
        </div>
        <p className="mt-6 text-center text-xs" style={{ color: C.textMuted }}>
          © 2026 Response Ledger · Complaint Governance Infrastructure
        </p>
      </div>
    </div>
  );
}
