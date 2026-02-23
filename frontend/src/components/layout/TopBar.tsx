"use client";

import { useAuth } from "@/providers/AuthProvider";

const TC = {
  bg: "#0F1521",
  border: "#1E2D42",
  green: "#00D48C",
  greenSoft: "#0A2A1E",
  greenText: "#34EFA8",
  textPrimary: "#F1F5F9",
  textMuted: "#64748B",
  hover: "#1A2436",
};

export function TopBar() {
  const { user, logout } = useAuth();

  return (
    <header
      className="flex h-14 items-center justify-between px-6"
      style={{ background: TC.bg, borderBottom: `1px solid ${TC.border}`, fontFamily: "Inter, sans-serif" }}
    >
      <div className="flex items-center gap-2">
        <span className="text-sm font-semibold" style={{ color: TC.textPrimary }}>Response Ledger</span>
        <span style={{ color: TC.border }}>·</span>
        <span className="text-sm" style={{ color: TC.textMuted }}>Dashboard</span>
      </div>

      <div className="flex items-center gap-1">
        {/* Search */}
        <button
          className="flex h-9 w-9 items-center justify-center rounded-lg transition-colors"
          style={{ color: TC.textMuted }}
          onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = TC.hover; }}
          onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
        >
          <svg width="17" height="17" viewBox="0 0 18 18" fill="none">
            <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.5" />
            <path d="M12 12l4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </button>

        {/* Notifications */}
        <button
          className="relative flex h-9 w-9 items-center justify-center rounded-lg transition-colors"
          style={{ color: TC.textMuted }}
          onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = TC.hover; }}
          onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
        >
          <svg width="17" height="17" viewBox="0 0 18 18" fill="none">
            <path d="M4 7a5 5 0 0110 0v2l2 3H2l2-3V7z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
            <path d="M7 14a2 2 0 004 0" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full" style={{ background: TC.green }} />
        </button>

        <div className="mx-2 h-5 w-px" style={{ background: TC.border }} />

        {/* User avatar + logout */}
        <button
          onClick={logout}
          title="Sign out"
          className="flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 transition-colors"
          onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = TC.hover; }}
          onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
        >
          <div
            className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold"
            style={{ background: TC.greenSoft, color: TC.greenText, border: `1px solid ${TC.green}40` }}
          >
            {user?.email?.charAt(0).toUpperCase() ?? "U"}
          </div>
          <span className="hidden text-sm sm:block" style={{ color: TC.textPrimary }}>
            {user?.email?.split("@")[0] ?? "User"}
          </span>
        </button>
      </div>
    </header>
  );
}
