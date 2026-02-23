"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

const navItems = [
  {
    label: "Views",
    href: "/dashboard",
    icon: (
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
        <path
          d="M3 4a1 1 0 011-1h12a1 1 0 011 1v2a1 1 0 01-1 1H4a1 1 0 01-1-1V4zM3 10a1 1 0 011-1h5a1 1 0 011 1v6a1 1 0 01-1 1H4a1 1 0 01-1-1v-6zM12 10a1 1 0 011-1h3a1 1 0 011 1v6a1 1 0 01-1 1h-3a1 1 0 01-1-1v-6z"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    label: "Tickets",
    href: "/tickets",
    icon: (
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
        <path
          d="M3 5h14M3 10h14M3 15h8"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    ),
  },
  {
    label: "Customers",
    href: "/customers",
    icon: (
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
        <circle cx="10" cy="7" r="3.5" stroke="currentColor" strokeWidth="1.5" />
        <path
          d="M3 17.5c0-3.5 3-5.5 7-5.5s7 2 7 5.5"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    ),
  },
  {
    label: "Reporting",
    href: "/reporting",
    icon: (
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
        <rect x="3" y="10" width="3" height="7" rx="0.5" stroke="currentColor" strokeWidth="1.5" />
        <rect x="8.5" y="6" width="3" height="11" rx="0.5" stroke="currentColor" strokeWidth="1.5" />
        <rect x="14" y="3" width="3" height="14" rx="0.5" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    ),
  },
  {
    label: "Settings",
    href: "/settings",
    icon: (
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
        <circle cx="10" cy="10" r="2.5" stroke="currentColor" strokeWidth="1.5" />
        <path
          d="M10 2v2M10 16v2M2 10h2M16 10h2M4.93 4.93l1.41 1.41M13.66 13.66l1.41 1.41M4.93 15.07l1.41-1.41M13.66 6.34l1.41-1.41"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    ),
  },
];

/* Icon-only rail icons (far left strip) */
const railIcons = [
  /* Dashboard/Home */
  <svg key="home" width="22" height="22" viewBox="0 0 22 22" fill="none">
    <rect x="3" y="3" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
    <rect x="12" y="3" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
    <rect x="3" y="12" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
    <rect x="12" y="12" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
  </svg>,
  /* Tickets */
  <svg key="tickets" width="22" height="22" viewBox="0 0 22 22" fill="none">
    <path
      d="M4 6h14M4 11h14M4 16h8"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  </svg>,
  /* People */
  <svg key="people" width="22" height="22" viewBox="0 0 22 22" fill="none">
    <circle cx="11" cy="8" r="3.5" stroke="currentColor" strokeWidth="1.5" />
    <path
      d="M4 19c0-3 3-5.5 7-5.5s7 2.5 7 5.5"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  </svg>,
  /* Chart */
  <svg key="chart" width="22" height="22" viewBox="0 0 22 22" fill="none">
    <rect x="3" y="11" width="3.5" height="7" rx="0.5" stroke="currentColor" strokeWidth="1.5" />
    <rect x="9" y="7" width="3.5" height="11" rx="0.5" stroke="currentColor" strokeWidth="1.5" />
    <rect x="15" y="4" width="3.5" height="14" rx="0.5" stroke="currentColor" strokeWidth="1.5" />
  </svg>,
  /* Lock / Admin */
  <svg key="admin" width="22" height="22" viewBox="0 0 22 22" fill="none">
    <rect x="5" y="10" width="12" height="8" rx="2" stroke="currentColor" strokeWidth="1.5" />
    <path
      d="M8 10V7a3 3 0 016 0v3"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  </svg>,
];

// Dark theme tokens
const DC = {
  rail: "#0D1117",
  panel: "#131929",
  border: "#1E2D42",
  green: "#00D48C",
  greenSoft: "#0A2A1E",
  greenText: "#34EFA8",
  textPrimary: "#F1F5F9",
  textSecondary: "#94A3B8",
  textMuted: "#64748B",
};

export function Sidebar() {
  const pathname = usePathname();
  const [activeRail, setActiveRail] = useState(0);

  return (
    <aside className="flex h-full" style={{ fontFamily: "Inter, sans-serif" }}>
      {/* Icon Rail */}
      <div className="flex w-[56px] flex-col items-center gap-1 py-3"
        style={{ background: DC.rail, borderRight: `1px solid ${DC.border}` }}>
        {/* Logo mark */}
        <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl"
          style={{ background: DC.green }}>
          <svg width="18" height="18" viewBox="0 0 22 22" fill="none">
            <path d="M11 2L20 7V15L11 20L2 15V7L11 2Z" fill="#061510" />
          </svg>
        </div>

        {railIcons.map((icon, idx) => (
          <button
            key={idx}
            onClick={() => setActiveRail(idx)}
            className="flex h-10 w-10 items-center justify-center rounded-lg transition-all"
            style={{
              background: activeRail === idx ? DC.greenSoft : "transparent",
              color: activeRail === idx ? DC.greenText : DC.textMuted,
              border: activeRail === idx ? `1px solid ${DC.green}40` : "1px solid transparent",
            }}
          >
            {icon}
          </button>
        ))}
      </div>

      {/* Expanded Panel */}
      <div className="flex w-[180px] flex-col"
        style={{ background: DC.panel, borderRight: `1px solid ${DC.border}` }}>
        {/* Panel Header */}
        <div className="flex h-14 items-center gap-2 px-4"
          style={{ borderBottom: `1px solid ${DC.border}` }}>
          <span className="text-sm font-semibold" style={{ color: DC.textPrimary }}>Home</span>
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" style={{ color: DC.textMuted }}>
            <path d="M3 5l3 3 3-3" stroke="currentColor" strokeWidth="1.5"
              strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>

        {/* Nav links */}
        <nav className="flex-1 px-2 py-3">
          <ul className="flex flex-col gap-0.5">
            {navItems.map((item) => {
              const isActive = pathname === item.href ||
                (item.href !== "/dashboard" && pathname.startsWith(item.href + "/"));
              return (
                <li key={item.label}>
                  <Link
                    href={item.href}
                    className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-all"
                    style={{
                      background: isActive ? DC.greenSoft : "transparent",
                      color: isActive ? DC.greenText : DC.textSecondary,
                      border: isActive ? `1px solid ${DC.green}30` : "1px solid transparent",
                    }}
                  >
                    <span className="shrink-0">{item.icon}</span>
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Footer */}
        <div className="px-4 py-3" style={{ borderTop: `1px solid ${DC.border}` }}>
          <p className="text-xs" style={{ color: DC.textMuted }}>Response Ledger v1.0</p>
        </div>
      </div>
    </aside>
  );
}
