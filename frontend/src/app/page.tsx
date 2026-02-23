"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";

// ─── Design tokens ──────────────────────────────────────────────────────────────
const C = {
  bg: "#0B0E1A",
  bgCard: "#131929",
  bgCardAlt: "#0F1521",
  bgDeep: "#080B15",
  border: "#1E2D42",
  borderLight: "#243147",
  green: "#00D48C",
  greenSoft: "#0A2A1E",
  greenText: "#34EFA8",
  textPrimary: "#F1F5F9",
  textSecondary: "#94A3B8",
  textMuted: "#64748B",
  badge: "#0F2237",
  badgeText: "#38BDF8",
  red: "#EF4444",
  amber: "#F59E0B",
  blue: "#3B82F6",
  purple: "#A855F7",
};

const AV = {
  elena:  "https://i.pravatar.cc/150?img=47",
  marcus: "https://i.pravatar.cc/150?img=12",
  aisha:  "https://i.pravatar.cc/150?img=44",
  james:  "https://i.pravatar.cc/150?img=1",
  priya:  "https://i.pravatar.cc/150?img=49",
  carlos: "https://i.pravatar.cc/150?img=3",
  sophia: "https://i.pravatar.cc/150?img=26",
  noah:   "https://i.pravatar.cc/150?img=11",
  raj:    "https://i.pravatar.cc/150?img=8",
  diana:  "https://i.pravatar.cc/150?img=32",
};

// ─── Mock data for interactive dashboard ─────────────────────────────────────
const MOCK_TICKETS = [
  {
    id: "#TK-2891", subject: "Unauthorized $3,200 charge", score: 0.87,
    priority: "CRITICAL", color: C.red, bar: 87,
    breakdown: [
      { label: "Financial Threshold Rule", v: 0.40, pct: 46, color: C.blue,   detail: "Amount > $1,000 triggers mandatory HIGH base weight via guardrail." },
      { label: "Repeat Complaint (30d)",   v: 0.15, pct: 17, color: C.purple, detail: "Customer filed 2 complaints in 30 days. State multiplier applied: 1.3×." },
      { label: "OpenAI Adjustment",        v: 0.22, pct: 25, color: C.green,  detail: "Frustrated tone, urgency keywords, financial dispute signals detected." },
      { label: "State Multiplier",         v: 0.10, pct: 12, color: C.amber,  detail: "Enterprise customer tier. Historical escalations: 3." },
    ],
    guardrail: { status: "ENFORCED", color: C.red,   msg: "Financial guardrail: auto-upgraded to CRITICAL" },
  },
  {
    id: "#TK-2890", subject: "Account suddenly suspended", score: 0.74,
    priority: "HIGH", color: C.amber, bar: 74,
    breakdown: [
      { label: "Account Access Rule",  v: 0.35, pct: 47, color: C.blue,   detail: "Full account suspension: high-priority access denial rule fired." },
      { label: "OpenAI Adjustment",    v: 0.28, pct: 38, color: C.green,  detail: "Panicked tone, time-sensitive language, access emergency detected." },
      { label: "State Multiplier",     v: 0.11, pct: 15, color: C.purple, detail: "No prior complaints. Customer onboarded 14 days ago." },
    ],
    guardrail: { status: "PASS", color: C.green, msg: "No guardrail triggered. AI within ±0.3 cap." },
  },
  {
    id: "#TK-2889", subject: "Refund not received after 14d", score: 0.52,
    priority: "HIGH", color: C.amber, bar: 52,
    breakdown: [
      { label: "Billing Delay Rule",   v: 0.30, pct: 58, color: C.blue,   detail: "Pending refund > 10 days triggers billing escalation rule." },
      { label: "OpenAI Adjustment",    v: 0.17, pct: 33, color: C.green,  detail: "Disappointed tone, refund keyword, time reference detected." },
      { label: "State Multiplier",     v: 0.05, pct: 9,  color: C.purple, detail: "First complaint. Standard customer tier. No decay applied." },
    ],
    guardrail: { status: "PASS", color: C.green, msg: "No guardrail triggered. Score in normal range." },
  },
  {
    id: "#TK-2888", subject: "How do I change my password?", score: 0.09,
    priority: "LOW", color: C.textMuted, bar: 9,
    breakdown: [
      { label: "General Inquiry Rule", v: 0.08, pct: 89, color: C.blue,   detail: "Self-service query. No financial or account-access impact." },
      { label: "OpenAI Adjustment",    v: 0.01, pct: 11, color: C.green,  detail: "Neutral tone. Simple FAQ. No urgency signals detected." },
    ],
    guardrail: { status: "PASS", color: C.green, msg: "Correctly classified as LOW. No escalation." },
  },
];

// ─── Heatmap click data ───────────────────────────────────────────────────────
const HEATMAP = [
  [
    { color: "#DC2626", count: 3, label: "Critical – Fraud disputes" },
    { color: "#DC2626", count: 2, label: "Critical – Account locked" },
    { color: "#F59E0B", count: 5, label: "High – Billing delays" },
    { color: "#22C55E", count: 9, label: "Normal – General queries" },
  ],
  [
    { color: "#DC2626", count: 1, label: "Critical – Regulatory notice" },
    { color: "#F59E0B", count: 4, label: "High – Refund requests" },
    { color: "#22C55E", count: 7, label: "Normal – Onboarding" },
    { color: "#22C55E", count: 11, label: "Normal – Feature questions" },
  ],
  [
    { color: "#F59E0B", count: 3, label: "High – Failed transactions" },
    { color: "#22C55E", count: 6, label: "Normal – Account updates" },
    { color: "#22C55E", count: 8, label: "Normal – Password resets" },
    { color: "#64748B", count: 2, label: "Low – Feedback / suggestions" },
  ],
];

// ─── Architecture layer descriptions ─────────────────────────────────────────
const ARCH_LAYERS = [
  {
    layer: "Ingestion",
    items: [
      { name: "Zendesk Webhook",    desc: "Zendesk triggers a signed HTTP POST to your endpoint on ticket create/update." },
      { name: "HMAC Validation",    desc: "Payload signature verified against your webhook secret before any processing begins." },
      { name: "Payload Normalizer", desc: "Maps Zendesk field names to internal schema. Handles tags as strings or arrays." },
    ],
    color: C.badgeText,
  },
  {
    layer: "Processing",
    items: [
      { name: "Celery Worker",        desc: "Async task worker. Validates payload and enqueues scoring job in Redis." },
      { name: "Rule Engine (6 rules)", desc: "Deterministic evaluation: financial, regulatory, account, billing, repeat, general." },
      { name: "OpenAI Classifier",    desc: "GPT-4o classifies ticket intent. Adjustment capped at ±0.3 of base score." },
    ],
    color: C.purple,
  },
  {
    layer: "Governance",
    items: [
      { name: "Guardrail Engine",  desc: "Hard overrides: financial threshold, regulatory tags, critical ticket protection." },
      { name: "State Multipliers", desc: "Rolling 30-day window. Customer and system multipliers max at 1.5× with exponential decay." },
      { name: "Policy Versioner",  desc: "Weight changes snapshot a new PolicyVersion. Previous scoring events remain traceable." },
    ],
    color: C.amber,
  },
  {
    layer: "Delivery",
    items: [
      { name: "Zendesk API Client", desc: "Updates priority field and posts an internal note with metadata breakdown only." },
      { name: "Tenacity Retry (5×)", desc: "Exponential backoff on API failures. Max 5 retries. Logs each attempt with structlog." },
      { name: "Audit Logger",       desc: "Immutable append-only ScoringEvent persisted with full rule + AI + state breakdown." },
    ],
    color: C.green,
  },
  {
    layer: "Monitoring",
    items: [
      { name: "Reconciler (5min)",  desc: "Ensures all open tickets have a current scoring event. Rescores stale tickets." },
      { name: "Breach Alerting",    desc: "Creates alert record. Triggers Zendesk internal note on the affected ticket." },
    ],
    color: C.red,
  },
];

// ─── CSS animations ───────────────────────────────────────────────────────────
const CSS = `
  @keyframes pulse-dot {
    0%, 100% { opacity: 1; transform: scale(1); }
    50%       { opacity: 0.55; transform: scale(0.82); }
  }
  @keyframes pulse-ring {
    0%   { transform: scale(1); opacity: 0.5; }
    100% { transform: scale(2.8); opacity: 0; }
  }
  @keyframes ticker-slide {
    0%   { transform: translateX(0); }
    100% { transform: translateX(-50%); }
  }
  @keyframes fade-up {
    from { opacity: 0; transform: translateY(18px); }
    to   { opacity: 1; transform: translateY(0); }
  }
  @keyframes hero-glow {
    0%, 100% { opacity: 0.55; }
    50%       { opacity: 0.85; }
  }
  @keyframes score-bar {
    from { width: 0; }
  }
  @keyframes slide-down {
    from { opacity: 0; transform: translateY(-6px); }
    to   { opacity: 1; transform: translateY(0); }
  }
  @keyframes pop-in {
    from { opacity: 0; transform: scale(0.92); }
    to   { opacity: 1; transform: scale(1); }
  }
  .card-lift {
    transition: transform 0.22s ease, box-shadow 0.22s ease, border-color 0.22s ease;
  }
  .card-lift:hover {
    transform: translateY(-5px);
    box-shadow: 0 24px 48px #00000050, 0 0 0 1px #00D48C25;
    border-color: #00D48C35 !important;
  }
  .btn-green {
    transition: opacity 0.15s, transform 0.15s, box-shadow 0.15s;
  }
  .btn-green:hover {
    opacity: 0.88;
    transform: translateY(-2px);
    box-shadow: 0 10px 28px #00D48C35;
  }
  .btn-ghost {
    transition: background 0.15s, color 0.15s;
  }
  .btn-ghost:hover { background: #1A2436 !important; }
  .nav-link { transition: color 0.14s; }
  .nav-link:hover { color: #F1F5F9 !important; }
  .score-bar-fill { animation: score-bar 1.0s ease both; }
  .fade-up { animation: fade-up 0.55s ease both; }
  .slide-down { animation: slide-down 0.25s ease both; }
  .pop-in { animation: pop-in 0.2s ease both; }
  .pricing-popular { animation: hero-glow 3s ease-in-out infinite; }
  .ticket-row {
    cursor: pointer;
    transition: background 0.15s, border-color 0.15s;
  }
  .ticket-row:hover { background: #1A2436 !important; }
  .bar-row {
    cursor: pointer;
    border-radius: 8px;
    transition: background 0.15s;
    padding: 4px 6px;
    margin: 0 -6px;
  }
  .bar-row:hover { background: #1A2436; }
  .heatmap-cell {
    cursor: pointer;
    transition: opacity 0.15s, transform 0.15s;
  }
  .heatmap-cell:hover { opacity: 0.8; transform: scale(1.08); }
  .arch-chip {
    cursor: pointer;
    transition: background 0.15s, color 0.15s, border-color 0.15s;
  }
  .arch-chip:hover { border-color: #00D48C50 !important; }
`;

// ─── Animated counter hook ────────────────────────────────────────────────────
function useCounter(target: number, duration = 1600) {
  const [value, setValue] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver((entries) => {
      if (!entries[0].isIntersecting) return;
      obs.disconnect();
      const start = Date.now();
      const tick = () => {
        const t = Math.min((Date.now() - start) / duration, 1);
        setValue(Math.round((1 - Math.pow(1 - t, 3)) * target));
        if (t < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }, { threshold: 0.5 });
    obs.observe(el);
    return () => obs.disconnect();
  }, [target, duration]);
  return { value, ref };
}

// ═══════════════════════════════════════════════════════════════════════════════
// PAGE
// ═══════════════════════════════════════════════════════════════════════════════
export default function LandingPage() {
  return (
    <>
      <style>{CSS}</style>
      <div style={{ background: C.bg, color: C.textPrimary, fontFamily: "Inter, sans-serif", overflowX: "hidden" }}>
        <Navbar />
        <HeroSection />
        <StatsBar />
        <LogoBar />
        <ProblemSection />
        <FeaturesSection />
        <HowItWorksSection />
        <TestimonialsSection />
        <PricingSection />
        <SecuritySection />
        <CtaSection />
        <SiteFooter />
      </div>
    </>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// NAVBAR
// ═══════════════════════════════════════════════════════════════════════════════
function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const h = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", h);
    return () => window.removeEventListener("scroll", h);
  }, []);

  return (
    <nav className="sticky top-0 z-50" style={{
      background: scrolled ? `${C.bgDeep}F2` : `${C.bg}EE`,
      backdropFilter: "blur(16px)",
      borderBottom: `1px solid ${scrolled ? C.border : "transparent"}`,
      transition: "background 0.3s, border-color 0.3s",
    }}>
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ background: C.green }}>
            <HexIcon />
          </div>
          <span className="text-[17px] font-bold tracking-tight" style={{ color: C.textPrimary }}>
            Response Ledger
          </span>
        </div>

        <div className="hidden items-center gap-7 md:flex">
          {[
            { label: "Features", href: "#features" },
            { label: "How It Works", href: "#how-it-works" },
            { label: "Pricing", href: "#pricing" },
            { label: "Security", href: "#security" },
          ].map(({ label, href }) => (
            <a key={label} href={href} className="nav-link text-sm font-medium"
              style={{ color: C.textSecondary }}>{label}</a>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden items-center gap-2 rounded-full px-3 py-1 sm:flex"
            style={{ background: `${C.green}12`, border: `1px solid ${C.green}30` }}>
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full rounded-full" style={{
                background: C.green,
                animation: "pulse-ring 1.4s cubic-bezier(0.215,0.61,0.355,1) infinite",
              }} />
              <span className="relative inline-flex h-2 w-2 rounded-full"
                style={{ background: C.green, animation: "pulse-dot 1.4s ease-in-out infinite" }} />
            </span>
            <span className="text-xs font-semibold" style={{ color: C.greenText }}>System Live</span>
          </div>
          <Link href="/login" className="btn-ghost rounded-lg px-4 py-2 text-sm font-medium"
            style={{ color: C.textSecondary, border: `1px solid ${C.border}` }}>
            Log In
          </Link>
          <Link href="/login" className="btn-green rounded-lg px-5 py-2 text-sm font-semibold"
            style={{ background: C.green, color: "#061510" }}>
            Start Free Trial
          </Link>
        </div>
      </div>
    </nav>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// HERO
// ═══════════════════════════════════════════════════════════════════════════════
function HeroSection() {
  return (
    <section className="relative overflow-hidden pb-28 pt-20">
      <div className="pointer-events-none absolute inset-0" style={{
        background: `radial-gradient(ellipse 80% 55% at 50% -5%, ${C.green}1A 0%, transparent 65%)`,
        animation: "hero-glow 5s ease-in-out infinite",
      }} />
      <div className="pointer-events-none absolute -left-40 top-40 h-72 w-72 rounded-full"
        style={{ background: `${C.blue}08`, filter: "blur(80px)" }} />
      <div className="pointer-events-none absolute -right-20 bottom-20 h-80 w-80 rounded-full"
        style={{ background: `${C.purple}08`, filter: "blur(80px)" }} />

      <div className="relative mx-auto max-w-6xl px-6">
        <div className="grid items-center gap-16 lg:grid-cols-2">
          <div className="fade-up">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold"
              style={{ background: C.badge, color: C.badgeText, border: `1px solid ${C.badgeText}30` }}>
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: C.badgeText }} />
              Zendesk-Native · AI-Governed · Compliance-Ready
            </div>

            <h1 className="mb-5 text-[52px] font-bold leading-[1.08] tracking-tight lg:text-[62px]"
              style={{ color: C.textPrimary }}>
              Complaint<br />
              <span style={{ color: C.green }}>Governance</span><br />
              Infrastructure.
            </h1>

            <p className="mb-4 max-w-lg text-[17px] leading-relaxed" style={{ color: C.textSecondary }}>
              When a $50K fraud complaint lands in the same queue as &ldquo;I forgot my password&rdquo; —
              Response Ledger makes sure your team knows the difference in under 200ms.
            </p>

            <p className="mb-9 max-w-lg text-sm leading-relaxed" style={{ color: C.textMuted }}>
              Hybrid AI + deterministic rule engine · Immutable audit log · Supervisor override workflow ·
              Zendesk native integration
            </p>

            <div className="flex flex-wrap items-center gap-4">
              <Link href="/login" className="btn-green inline-flex items-center gap-2.5 rounded-xl px-8 py-3.5 text-base font-semibold"
                style={{ background: C.green, color: "#061510" }}>
                Start Free Trial <ArrowRight size={18} />
              </Link>
              <Link href="/login" className="btn-ghost inline-flex items-center gap-2 rounded-xl px-7 py-3.5 text-base font-medium"
                style={{ color: C.textPrimary, border: `1px solid ${C.borderLight}` }}>
                <PlayIcon /> Watch Demo
              </Link>
            </div>

            <div className="mt-8 flex items-center gap-4">
              <StackedAvatars srcs={[AV.elena, AV.marcus, AV.aisha, AV.james, AV.priya]} size={34} />
              <div>
                <div className="flex items-center gap-1">
                  {[...Array(5)].map((_, i) => <Star key={i} size={13} />)}
                  <span className="ml-1.5 text-sm font-semibold" style={{ color: C.textPrimary }}>4.9</span>
                  <span className="text-sm" style={{ color: C.textMuted }}>/5 from 380 reviews</span>
                </div>
                <p className="mt-0.5 text-xs" style={{ color: C.textMuted }}>
                  Trusted by 2,400+ fintech support agents
                </p>
              </div>
            </div>
            <p className="mt-4 text-xs" style={{ color: C.textMuted }}>
              No credit card required · 14-day free trial · SOC 2 Type II certified
            </p>
          </div>

          <div style={{ animation: "fade-up 0.7s ease 0.15s both" }}>
            <DashboardMockup />
          </div>
        </div>
      </div>
    </section>
  );
}

// ─── Interactive Dashboard Mockup ─────────────────────────────────────────────
function DashboardMockup() {
  const [activeIdx, setActiveIdx] = useState(0);
  const [activeBar, setActiveBar] = useState<number | null>(null);
  const [heatCell, setHeatCell] = useState<{ ri: number; ci: number } | null>(null);
  const active = MOCK_TICKETS[activeIdx];

  return (
    <div className="relative rounded-2xl" style={{
      background: C.bgDeep,
      border: `1px solid ${C.border}`,
      boxShadow: `0 40px 80px #00000060, 0 0 0 1px ${C.border}, inset 0 1px 0 #FFFFFF08`,
    }}>
      {/* Window chrome */}
      <div className="flex items-center gap-2 border-b px-4 py-3" style={{ borderColor: C.border }}>
        <span className="h-3 w-3 rounded-full" style={{ background: "#EF4444" }} />
        <span className="h-3 w-3 rounded-full" style={{ background: "#F59E0B" }} />
        <span className="h-3 w-3 rounded-full" style={{ background: "#22C55E" }} />
        <span className="ml-3 text-xs font-medium" style={{ color: C.textMuted }}>
          Response Ledger — Dashboard
        </span>
        <span className="ml-auto flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full"
            style={{ background: C.green, animation: "pulse-dot 1.4s ease-in-out infinite" }} />
          <span className="text-xs" style={{ color: C.greenText }}>Live</span>
        </span>
      </div>

      {/* Metric row */}
      <div className="grid grid-cols-3 gap-px border-b" style={{ borderColor: C.border, background: C.border }}>
        {[
          { label: "Critical",  value: "3",     delta: "+2",    color: C.red },
          { label: "High",      value: "12",    delta: "+5",    color: C.amber },
          { label: "Avg Score", value: "0.74",  delta: "+0.08", color: C.blue },
        ].map(({ label, value, delta, color }) => (
          <div key={label} className="flex flex-col px-3 py-2.5" style={{ background: C.bgCard }}>
            <span className="text-[10px] font-medium" style={{ color: C.textMuted }}>{label}</span>
            <span className="text-[17px] font-bold" style={{ color }}>{value}</span>
            <span className="text-[9px]" style={{ color: C.green }}>▲ {delta}</span>
          </div>
        ))}
      </div>

      {/* Ticket queue — CLICKABLE */}
      <div className="border-b" style={{ borderColor: C.border }}>
        <div className="flex items-center justify-between px-3 py-1.5">
          <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: C.textMuted }}>
            Live Priority Queue — click a ticket
          </span>
          <span className="rounded px-1.5 py-0.5 text-[9px] font-bold"
            style={{ background: `${C.green}20`, color: C.green }}>247 Processing</span>
        </div>
        {MOCK_TICKETS.map((t, i) => (
          <div key={t.id}
            className="ticket-row flex items-center gap-2.5 border-t px-3 py-2"
            onClick={() => { setActiveIdx(i); setActiveBar(null); }}
            style={{
              borderColor: `${C.border}80`,
              background: activeIdx === i ? `${C.green}08` : "transparent",
              borderLeft: activeIdx === i ? `3px solid ${C.green}` : `3px solid transparent`,
            }}>
            <div style={{ width: 3, height: 26, borderRadius: 2, background: t.color, flexShrink: 0 }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-[11px] font-semibold" style={{ color: C.textPrimary }}>
                  {t.subject}
                </span>
                <span className="shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold"
                  style={{ background: `${t.color}20`, color: t.color }}>{t.priority}</span>
              </div>
              <div className="mt-1 flex items-center gap-2">
                <span className="text-[9px]" style={{ color: C.textMuted }}>{t.id}</span>
                <div className="h-1 flex-1 rounded-full" style={{ background: C.border }}>
                  <div className="score-bar-fill h-full rounded-full"
                    style={{ width: `${t.bar}%`, background: t.color }} />
                </div>
                <span className="text-[9px] font-bold" style={{ color: t.color }}>{t.score}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Scoring breakdown — updates on ticket click */}
      <div className="px-3 py-3">
        <div className="slide-down" key={active.id}>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: C.textMuted }}>
              Breakdown — {active.id}
            </span>
            <span className="rounded px-1.5 py-0.5 text-[9px] font-bold"
              style={{ background: `${active.guardrail.color}20`, color: active.guardrail.color }}>
              {active.guardrail.status}
            </span>
          </div>

          {/* Score bars — CLICKABLE */}
          {active.breakdown.map((row, i) => (
            <div key={row.label}>
              <div className="bar-row" onClick={() => setActiveBar(activeBar === i ? null : i)}>
                <div className="flex justify-between text-[9px] mb-0.5" style={{ color: C.textMuted }}>
                  <span>{row.label}</span>
                  <span style={{ color: row.color }}>+{row.v} {activeBar === i ? "▲" : "▼"}</span>
                </div>
                <div className="h-1 w-full rounded-full" style={{ background: C.border }}>
                  <div className="score-bar-fill h-full rounded-full"
                    style={{ width: `${row.pct}%`, background: row.color }} />
                </div>
              </div>
              {activeBar === i && (
                <div className="slide-down mt-1 mb-2 rounded-lg px-3 py-2 text-[10px] leading-relaxed"
                  style={{ background: `${row.color}10`, border: `1px solid ${row.color}30`, color: C.textSecondary }}>
                  {row.detail}
                </div>
              )}
            </div>
          ))}

          <div className="mt-2 rounded-lg px-3 py-2 text-[10px]"
            style={{ background: C.greenSoft, border: `1px solid ${C.green}30`, color: C.textMuted }}>
            {active.guardrail.msg}
          </div>

          {/* Final score */}
          <div className="mt-2 flex items-center justify-between rounded-lg px-3 py-2"
            style={{ background: `${active.color}12`, border: `1px solid ${active.color}30` }}>
            <span className="text-[10px] font-semibold" style={{ color: C.textPrimary }}>Final Score</span>
            <span className="text-[13px] font-bold" style={{ color: active.color }}>
              {active.score} · {active.priority}
            </span>
          </div>
        </div>
      </div>

      {/* Priority heatmap — CLICKABLE cells */}
      <div className="border-t px-3 pb-3 pt-2" style={{ borderColor: C.border }}>
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider" style={{ color: C.textMuted }}>
          Priority Heatmap — click a cell
        </p>
        <div className="grid grid-cols-4 gap-1.5">
          {HEATMAP.map((row, ri) =>
            row.map((cell, ci) => (
              <div key={`${ri}-${ci}`} className="heatmap-cell relative h-7 rounded-md"
                onClick={() => setHeatCell(heatCell?.ri === ri && heatCell?.ci === ci ? null : { ri, ci })}
                style={{ background: `${cell.color}30`, border: `1px solid ${heatCell?.ri === ri && heatCell?.ci === ci ? cell.color : cell.color + "50"}` }}>
                {heatCell?.ri === ri && heatCell?.ci === ci && (
                  <div className="pop-in absolute bottom-8 left-1/2 z-10 w-44 -translate-x-1/2 rounded-lg px-3 py-2 text-center text-[10px]"
                    style={{ background: C.bgCard, border: `1px solid ${cell.color}60`, color: C.textSecondary, boxShadow: "0 8px 24px #00000060" }}>
                    <span className="font-bold" style={{ color: cell.color }}>{cell.count} tickets</span>
                    <br />{cell.label}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
        <div className="mt-2 flex justify-between text-[9px]" style={{ color: C.textMuted }}>
          <span style={{ color: "#DC2626" }}>■ Critical</span>
          <span style={{ color: "#F59E0B" }}>■ High</span>
          <span style={{ color: "#22C55E" }}>■ Normal</span>
          <span>■ Low</span>
        </div>
      </div>

      <div className="pointer-events-none absolute -inset-px rounded-2xl"
        style={{ boxShadow: `0 0 60px ${C.green}10` }} />
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// STATS BAR
// ═══════════════════════════════════════════════════════════════════════════════
function StatsBar() {
  const c1 = useCounter(200);
  const c3 = useCounter(5);
  const c4 = useCounter(0);

  const stats = [
    { refEl: c1.ref, display: `< ${c1.value}ms`, label: "Avg scoring latency",     sublabel: "webhook to Zendesk update" },
    { refEl: c3.ref, display: `${c3.value}M+`,   label: "Tickets scored daily",    sublabel: "across 120+ organizations" },
    { refEl: c4.ref, display: `${c4.value}`,      label: "Unauthorized downgrades", sublabel: "guardrails enforced 100%" },
  ];

  return (
    <div style={{ borderTop: `1px solid ${C.border}`, borderBottom: `1px solid ${C.border}`, background: C.bgCardAlt }}>
      <div className="mx-auto max-w-6xl px-6 py-10">
        <div className="grid grid-cols-2 gap-8 lg:grid-cols-3">
          {stats.map(({ refEl, display, label, sublabel }) => (
            <div key={label} ref={refEl} className="text-center">
              <p className="text-4xl font-bold tracking-tight" style={{ color: C.greenText }}>{display}</p>
              <p className="mt-1 text-sm font-semibold" style={{ color: C.textPrimary }}>{label}</p>
              <p className="text-xs" style={{ color: C.textMuted }}>{sublabel}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// LOGO BAR
// ═══════════════════════════════════════════════════════════════════════════════
function LogoBar() {
  const brands = ["Stripe", "Revolut", "Flutterwave", "Paystack", "Wise", "Monzo", "Brex", "Chime",
                  "Plaid", "Marqeta", "Rapyd", "Adyen"];
  const doubled = [...brands, ...brands];
  return (
    <div style={{ borderBottom: `1px solid ${C.border}` }}>
      <div className="mx-auto max-w-6xl px-6 py-6">
        <p className="mb-5 text-center text-xs font-semibold uppercase tracking-widest" style={{ color: C.textMuted }}>
          Processing tickets for leading fintech teams worldwide
        </p>
        <div style={{ overflow: "hidden" }}>
          <div style={{ display: "flex", gap: 56, animation: "ticker-slide 28s linear infinite", width: "max-content" }}>
            {doubled.map((name, i) => (
              <span key={i} className="whitespace-nowrap text-sm font-bold" style={{ color: C.textMuted }}>{name}</span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// PROBLEM / SOLUTION
// ═══════════════════════════════════════════════════════════════════════════════
function ProblemSection() {
  return (
    <section className="py-28">
      <div className="mx-auto max-w-6xl px-6">
        <div className="mb-14 text-center">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest" style={{ color: C.red }}>The Stakes</p>
          <h2 className="text-4xl font-bold" style={{ color: C.textPrimary }}>
            Not every complaint is equal.<br />
            <span style={{ color: C.green }}>Your system should know that.</span>
          </h2>
        </div>
        <div className="grid items-stretch gap-6 lg:grid-cols-2">
          <div className="card-lift rounded-2xl p-8" style={{ background: `${C.red}08`, border: `1px solid ${C.red}25` }}>
            <div className="mb-6 flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ background: `${C.red}20` }}>
                <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                  <path d="M9 2L16 14H2L9 2Z" stroke={C.red} strokeWidth="1.5" strokeLinejoin="round" />
                  <path d="M9 8v3M9 13v.5" stroke={C.red} strokeWidth="1.5" strokeLinecap="round" />
                </svg>
              </div>
              <h3 className="text-lg font-bold" style={{ color: C.red }}>Before Response Ledger</h3>
            </div>
            <div className="space-y-3">
              {[
                { ticket: "Fraud — $12,000 unauthorized transfer", badge: "NORMAL", bc: C.textMuted },
                { ticket: '"I forgot my password"',               badge: "HIGH",   bc: C.amber },
                { ticket: "Regulatory breach — MAS notice",       badge: "LOW",    bc: C.textMuted },
                { ticket: "Duplicate subscription charge $29",    badge: "NORMAL", bc: C.textMuted },
              ].map(({ ticket, badge, bc }) => (
                <div key={ticket} className="flex items-center justify-between rounded-lg px-4 py-3"
                  style={{ background: `${C.red}0A`, border: `1px solid ${C.red}18` }}>
                  <span className="text-sm" style={{ color: C.textSecondary }}>{ticket}</span>
                  <span className="ml-3 shrink-0 rounded px-2 py-0.5 text-xs font-bold"
                    style={{ background: `${bc}20`, color: bc }}>{badge}</span>
                </div>
              ))}
            </div>
            <p className="mt-5 text-sm" style={{ color: C.red }}>
              ✗ Manual triage · Wrong priorities · Compliance risk · Regulatory exposure
            </p>
          </div>

          <div className="card-lift rounded-2xl p-8" style={{ background: C.greenSoft, border: `1px solid ${C.green}30` }}>
            <div className="mb-6 flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ background: `${C.green}25` }}>
                <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                  <path d="M9 1L16 4.5V9C16 13 12.8 16.7 9 17.5C5.2 16.7 2 9 2 9V4.5L9 1Z"
                    stroke={C.green} strokeWidth="1.5" strokeLinejoin="round" />
                  <path d="M6.5 9l2 2 3.5-3.5" stroke={C.green} strokeWidth="1.5"
                    strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
              <h3 className="text-lg font-bold" style={{ color: C.greenText }}>With Response Ledger</h3>
            </div>
            <div className="space-y-3">
              {[
                { ticket: "Fraud — $12,000 unauthorized transfer", badge: "CRITICAL", bc: C.red,       score: "0.92" },
                { ticket: "Regulatory breach — MAS notice",        badge: "CRITICAL", bc: C.red,       score: "0.89" },
                { ticket: "Duplicate subscription charge $29",     badge: "HIGH",     bc: C.amber,     score: "0.61" },
                { ticket: '"I forgot my password"',               badge: "LOW",      bc: C.textMuted, score: "0.08" },
              ].map(({ ticket, badge, bc, score }) => (
                <div key={ticket} className="flex items-center justify-between rounded-lg px-4 py-3"
                  style={{ background: `${C.green}08`, border: `1px solid ${C.green}20` }}>
                  <span className="text-sm" style={{ color: C.textSecondary }}>{ticket}</span>
                  <div className="ml-3 flex shrink-0 items-center gap-2">
                    <span className="text-xs font-bold" style={{ color: C.greenText }}>{score}</span>
                    <span className="rounded px-2 py-0.5 text-xs font-bold"
                      style={{ background: `${bc}20`, color: bc }}>{badge}</span>
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-5 text-sm" style={{ color: C.green }}>
              ✓ Auto-scored in &lt;200ms · Guardrails enforced · Audit-ready decisions
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// FEATURES
// ═══════════════════════════════════════════════════════════════════════════════
function FeaturesSection() {
  return (
    <section id="features" className="py-24" style={{ borderTop: `1px solid ${C.border}` }}>
      <div className="mx-auto max-w-6xl px-6">
        <div className="mb-14 text-center">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest" style={{ color: C.green }}>Core Capabilities</p>
          <h2 className="text-4xl font-bold" style={{ color: C.textPrimary }}>Built for governance, not guesswork</h2>
          <p className="mx-auto mt-4 max-w-xl text-base" style={{ color: C.textSecondary }}>
            Every decision is explainable, auditable, and bounded by rules your compliance team controls.
          </p>
        </div>
        <div className="grid gap-6 md:grid-cols-3">
          <FeatureCard icon={<LayersIcon />} title="Hybrid Scoring Engine"
            sub="AI-bounded · Deterministic guardrails"
            body="Six rule categories set the base weight. OpenAI refines within ±0.3. State multipliers max at 1.5×. Hard guardrails prevent critical downgrades — always."
            visual={<ScoringVisual />} />
          <FeatureCard icon={<ShieldIcon />} title="Immutable Audit Log"
            sub="Every decision, forever traceable"
            body="Every scoring event persisted with rule breakdown, AI delta, state multipliers, and policy version ID. Full decision trail from webhook to priority assignment."
            visual={<AuditVisual />} />
          <FeatureCard icon={<CheckCircleIcon />} title="Supervisor Override Workflow"
            sub="Human oversight, always in the loop"
            body="Upgrades apply immediately. Downgrades require structured justification and explicit supervisor approval. Reprioritization is always event-driven and logged."
            visual={<OverrideVisual />} />
        </div>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { title: "Rule-Only Fallback",   body: "Stays operational even when OpenAI is down. Zero single point of failure." },
            { title: "Policy Versioning",    body: "Weight changes snapshot a new PolicyVersion. All previous events remain traceable." },
            { title: "Celery + Redis Queue", body: "Webhook enqueues scoring tasks. Reconciliation job runs every 5 minutes." },
            { title: "Zendesk Retry",        body: "Tenacity retry with exponential backoff. Up to 5 retries on API failures." },
          ].map(({ title, body }) => (
            <div key={title} className="card-lift rounded-xl p-5"
              style={{ background: C.bgCard, border: `1px solid ${C.border}` }}>
              <p className="mb-1 text-sm font-semibold" style={{ color: C.textPrimary }}>{title}</p>
              <p className="text-xs leading-relaxed" style={{ color: C.textSecondary }}>{body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ─── Interactive Scoring Visual ───────────────────────────────────────────────
function ScoringVisual() {
  const [active, setActive] = useState<number | null>(null);
  const rows = [
    { label: "Rule Engine (Base Weight)",     value: "0.55", pct: 63, color: C.blue,
      detail: "Evaluates 6 deterministic rules: financial, regulatory, account-access, billing, repeat-complaint, general-inquiry. Weights are configurable per policy version." },
    { label: "OpenAI Adjustment (±0.3 cap)",  value: "+0.22", pct: 25, color: C.green,
      detail: "GPT-4o analyzes ticket sentiment, urgency signals, and intent. Hard-capped at ±0.3 of the base score. Falls back to 0.0 adjustment if API is unavailable." },
    { label: "State Multipliers (max 1.5×)",  value: "+0.10", pct: 12, color: C.purple,
      detail: "Rolling 30-day window. Customer tier, repeat complaint frequency, and system-level signals apply bounded multipliers with exponential decay." },
  ];
  return (
    <div className="space-y-1">
      {rows.map((row, i) => (
        <div key={row.label}>
          <div className="bar-row" onClick={() => setActive(active === i ? null : i)}>
            <div className="mb-1 flex justify-between text-xs" style={{ color: C.textMuted }}>
              <span>{row.label}</span>
              <span style={{ color: row.color }}>{row.value} {active === i ? "▲" : "▼"}</span>
            </div>
            <div className="h-1.5 w-full rounded-full" style={{ background: C.border }}>
              <div className="score-bar-fill h-full rounded-full"
                style={{ width: `${row.pct}%`, background: row.color }} />
            </div>
          </div>
          {active === i && (
            <div className="slide-down mb-2 mt-1 rounded-lg px-3 py-2.5 text-xs leading-relaxed"
              style={{ background: `${row.color}10`, border: `1px solid ${row.color}30`, color: C.textSecondary }}>
              {row.detail}
            </div>
          )}
        </div>
      ))}
      <div className="mt-3 flex items-center justify-between rounded-lg px-3 py-2.5"
        style={{ background: C.greenSoft, border: `1px solid ${C.green}40` }}>
        <span className="text-xs font-semibold" style={{ color: C.textPrimary }}>Final Score</span>
        <span className="text-sm font-bold" style={{ color: C.greenText }}>0.87 · CRITICAL</span>
      </div>
    </div>
  );
}

// ─── Interactive Audit Visual ─────────────────────────────────────────────────
function AuditVisual() {
  const [active, setActive] = useState<number | null>(null);
  const rows = [
    {
      id: "#TK-2891", label: "Financial guardrail enforced → CRITICAL", status: "GUARDRAIL",
      detail: "PolicyVersion: v4 · Rule: financial_threshold · Base: 0.55 · AI: +0.22 · State: 1.3× · Final: 0.87 · Timestamp: 2026-02-22T09:14:02Z",
    },
    {
      id: "#TK-2890", label: "Rule: account_access (0.35) + AI (+0.28) → 0.74", status: "VERIFIED",
      detail: "PolicyVersion: v4 · Rule: account_access · Base: 0.35 · AI: +0.28 · State: 1.0× · Final: 0.74 · Timestamp: 2026-02-22T09:14:08Z",
    },
    {
      id: "#TK-2888", label: "Response threshold alert — ticket idle >3h", status: "ALERT",
      detail: "Response window: 4 hours · Elapsed: 3h 02m · Threshold: 75% · Pre-alert warning issued · Zendesk internal note posted.",
    },
  ];
  const statusColor: Record<string, string> = {
    GUARDRAIL: C.amber, VERIFIED: C.green, ALERT: C.red,
  };
  return (
    <div className="space-y-2">
      {rows.map((r, i) => (
        <div key={r.id}>
          <div className="bar-row flex items-start justify-between"
            onClick={() => setActive(active === i ? null : i)}>
            <div>
              <p className="text-xs font-semibold" style={{ color: C.textPrimary }}>{r.id}</p>
              <p className="mt-0.5 text-[10px]" style={{ color: C.textMuted }}>{r.label}</p>
            </div>
            <span className="ml-2 mt-0.5 shrink-0 rounded px-2 py-0.5 text-[10px] font-bold"
              style={{ background: `${statusColor[r.status]}20`, color: statusColor[r.status] }}>
              {r.status}
            </span>
          </div>
          {active === i && (
            <div className="slide-down mb-1 rounded-lg px-3 py-2 text-[10px] leading-relaxed font-mono"
              style={{ background: `${statusColor[r.status]}08`, border: `1px solid ${statusColor[r.status]}25`, color: C.textSecondary }}>
              {r.detail}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// ─── Interactive Override Visual ──────────────────────────────────────────────
function OverrideVisual() {
  const [active, setActive] = useState<number | null>(null);
  const items = [
    {
      src: AV.elena, name: "Elena P.", id: "OVR-285149", action: "APPROVE", color: "#22C55E",
      detail: "Ticket #TK-2891 upgraded: LOW → CRITICAL. Justification: Financial fraud exceeds $1,000 threshold. Approved by: Elena Petrova (Head of Ops). Applied immediately.",
    },
    {
      src: AV.marcus, name: "Marcus C.", id: "OVR-285150", action: "PENDING", color: C.amber,
      detail: "Ticket #TK-2890 downgrade request: CRITICAL → HIGH. Awaiting supervisor approval. Submitted by: Marcus Chen. Reason: Resolved access issue, no financial impact.",
    },
    {
      src: AV.aisha, name: "Aisha K.", id: "OVR-285151", action: "REJECT", color: C.red,
      detail: "Ticket #TK-2889 downgrade REJECTED. Reason: Regulatory ticket cannot be downgraded below HIGH. Guardrail: critical_protection. Rejected by: Aisha Kamara (CTO).",
    },
  ];
  return (
    <div className="space-y-2">
      {items.map((item, i) => (
        <div key={item.id}>
          <div className="bar-row flex items-center justify-between"
            onClick={() => setActive(active === i ? null : i)}>
            <div className="flex items-center gap-2">
              <img src={item.src} alt={item.name} className="h-7 w-7 rounded-full object-cover"
                style={{ border: `1px solid ${C.border}` }} />
              <div>
                <p className="text-xs font-semibold" style={{ color: C.textPrimary }}>{item.name}</p>
                <p className="text-[10px]" style={{ color: C.textMuted }}>{item.id}</p>
              </div>
            </div>
            <span className="rounded px-2 py-0.5 text-xs font-bold"
              style={{ background: `${item.color}20`, color: item.color }}>{item.action}</span>
          </div>
          {active === i && (
            <div className="slide-down mb-1 rounded-lg px-3 py-2 text-[10px] leading-relaxed"
              style={{ background: `${item.color}08`, border: `1px solid ${item.color}25`, color: C.textSecondary }}>
              {item.detail}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// HOW IT WORKS
// ═══════════════════════════════════════════════════════════════════════════════
function HowItWorksSection() {
  const [activeChip, setActiveChip] = useState<{ layer: number; item: number } | null>(null);

  const steps = [
    { n: "01", title: "Email arrives in Zendesk",   tag: "Ingestion",   body: "Customer sends an email. Zendesk trigger fires a signed webhook payload to your Response Ledger instance within milliseconds." },
    { n: "02", title: "Celery scoring task enqueued", tag: "Processing",  body: "Webhook handler validates HMAC signature, normalizes the payload, and enqueues a scoring task. Rule engine runs deterministically first." },
    { n: "03", title: "AI adjustment + guardrails",  tag: "Governance",  body: "OpenAI classifier adjusts the base score within ±0.3. Guardrails then enforce hard limits — financial and regulatory thresholds override AI automatically." },
    { n: "04", title: "Zendesk updated silently",    tag: "Delivery",    body: "Priority field updated via API. An internal note is added with scoring metadata only — complaint text is never logged or forwarded." },
  ];

  return (
    <section id="how-it-works" className="py-24" style={{ borderTop: `1px solid ${C.border}` }}>
      <div className="mx-auto max-w-6xl px-6">
        <div className="grid items-start gap-16 lg:grid-cols-2">
          <div>
            <p className="mb-3 text-xs font-semibold uppercase tracking-widest" style={{ color: C.green }}>How It Works</p>
            <h2 className="mb-4 text-4xl font-bold" style={{ color: C.textPrimary }}>
              From inbox to priority<br />in under 200ms
            </h2>
            <p className="mb-10 text-base leading-relaxed" style={{ color: C.textSecondary }}>
              Every ticket goes through the same deterministic pipeline. No guessing, no manual triage, no compliance risk.
            </p>
            <div className="space-y-0">
              {steps.map((step, i) => (
                <div key={step.n} className="flex gap-5">
                  <div className="flex flex-col items-center">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-bold"
                      style={{ background: C.greenSoft, color: C.greenText, border: `1px solid ${C.green}40` }}>
                      {step.n}
                    </div>
                    {i < steps.length - 1 && (
                      <div className="mt-1 w-px flex-1" style={{ background: C.border, minHeight: 32 }} />
                    )}
                  </div>
                  <div className={i < steps.length - 1 ? "pb-8" : ""}>
                    <div className="mb-1 flex items-center gap-2">
                      <p className="font-semibold" style={{ color: C.textPrimary }}>{step.title}</p>
                      <span className="rounded px-2 py-0.5 text-xs font-semibold"
                        style={{ background: C.badge, color: C.badgeText }}>{step.tag}</span>
                    </div>
                    <p className="text-sm leading-relaxed" style={{ color: C.textSecondary }}>{step.body}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Interactive Architecture card */}
          <div className="rounded-2xl p-8" style={{ background: C.bgCard, border: `1px solid ${C.border}` }}>
            <p className="mb-2 text-sm font-semibold uppercase tracking-widest" style={{ color: C.textMuted }}>
              System Architecture
            </p>
            <p className="mb-5 text-xs" style={{ color: C.textMuted }}>Click any component for details</p>
            <div className="space-y-3">
              {ARCH_LAYERS.map((layer, li) => (
                <div key={layer.layer} className="rounded-xl p-4"
                  style={{ background: `${C.bg}80`, border: `1px solid ${C.border}` }}>
                  <p className="mb-2 text-xs font-bold uppercase tracking-wider" style={{ color: layer.color }}>
                    {layer.layer}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {layer.items.map((item, ii) => (
                      <div key={item.name}>
                        <button
                          className="arch-chip rounded-md px-2.5 py-1 text-xs font-medium"
                          onClick={() => setActiveChip(
                            activeChip?.layer === li && activeChip?.item === ii ? null : { layer: li, item: ii }
                          )}
                          style={{
                            background: activeChip?.layer === li && activeChip?.item === ii ? `${layer.color}20` : C.bgCard,
                            color: activeChip?.layer === li && activeChip?.item === ii ? layer.color : C.textSecondary,
                            border: `1px solid ${activeChip?.layer === li && activeChip?.item === ii ? layer.color + "60" : C.border}`,
                          }}>
                          {item.name}
                        </button>
                        {activeChip?.layer === li && activeChip?.item === ii && (
                          <div className="slide-down mt-2 rounded-lg px-3 py-2 text-xs leading-relaxed"
                            style={{ background: `${layer.color}10`, border: `1px solid ${layer.color}30`, color: C.textSecondary }}>
                            {item.desc}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// TESTIMONIALS
// ═══════════════════════════════════════════════════════════════════════════════
function TestimonialsSection() {
  return (
    <section className="py-24" style={{ borderTop: `1px solid ${C.border}` }}>
      <div className="mx-auto max-w-6xl px-6">
        <div className="mb-12 text-center">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest" style={{ color: C.green }}>Customer Stories</p>
          <h2 className="text-4xl font-bold" style={{ color: C.textPrimary }}>Real teams. Real results.</h2>
        </div>
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="card-lift rounded-2xl p-8 lg:col-span-2"
            style={{ background: C.bgCard, border: `1px solid ${C.border}` }}>
            <div className="mb-5 flex gap-1">{[...Array(5)].map((_, i) => <Star key={i} size={16} />)}</div>
            <p className="mb-8 text-lg leading-relaxed" style={{ color: C.textSecondary }}>
              &ldquo;Our response times for critical tickets dropped by 40% in the first month. The supervisor override
              workflow gave compliance the confidence that AI is never acting unilaterally. Zero unauthorized downgrades
              on regulatory tickets since deployment. For a MAS-regulated institution, that&apos;s non-negotiable.&rdquo;
            </p>
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              <div className="flex items-center gap-4">
                <img src={AV.elena} alt="Elena Petrova" className="h-14 w-14 rounded-full object-cover"
                  style={{ border: `2px solid ${C.green}50` }} />
                <div>
                  <p className="font-semibold" style={{ color: C.textPrimary }}>Elena Petrova</p>
                  <p className="text-sm" style={{ color: C.textMuted }}>Head of Support Operations</p>
                  <p className="text-xs font-semibold" style={{ color: C.green }}>FinCore · Singapore</p>
                </div>
              </div>
              <div className="flex gap-8 sm:ml-auto">
                <Stat value="40%" label="Faster critical response" />
                <Stat value="40%" label="Fewer escalations" />
                <Stat value="0" label="Unauthorized downgrades" />
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-6">
            {[
              {
                src: AV.marcus, name: "Marcus Chen", role: "VP Engineering · Stripe",
                quote: "The audit trail is what sold our compliance team. Every single AI decision is bounded, explainable, and permanently immutable. We cited Response Ledger as a SOC 2 control.",
              },
              {
                src: AV.aisha, name: "Aisha Kamara", role: "CTO · Flutterwave",
                quote: "During an OpenAI outage, Response Ledger seamlessly fell back to rule-only mode. Not a single ticket was misprioritized. That resilience is exactly what our enterprise clients demand.",
              },
            ].map(({ src, name, role, quote }) => (
              <div key={name} className="card-lift flex-1 rounded-2xl p-6"
                style={{ background: C.bgCard, border: `1px solid ${C.border}` }}>
                <div className="mb-3 flex gap-0.5">{[...Array(5)].map((_, i) => <Star key={i} size={12} />)}</div>
                <p className="mb-5 text-sm leading-relaxed" style={{ color: C.textSecondary }}>&ldquo;{quote}&rdquo;</p>
                <div className="flex items-center gap-3">
                  <img src={src} alt={name} className="h-10 w-10 rounded-full object-cover"
                    style={{ border: `2px solid ${C.border}` }} />
                  <div>
                    <p className="text-sm font-semibold" style={{ color: C.textPrimary }}>{name}</p>
                    <p className="text-xs" style={{ color: C.textMuted }}>{role}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center gap-4">
          <div className="flex flex-wrap items-center justify-center gap-5">
            {[
              { src: AV.james,  name: "James T.",  role: "Support Lead" },
              { src: AV.priya,  name: "Priya S.",  role: "Ops Manager" },
              { src: AV.carlos, name: "Carlos M.", role: "Compliance Eng" },
              { src: AV.sophia, name: "Sophia L.", role: "Head of CX" },
              { src: AV.noah,   name: "Noah K.",   role: "SRE" },
              { src: AV.raj,    name: "Raj P.",    role: "Prod Manager" },
              { src: AV.diana,  name: "Diana R.",  role: "Risk Officer" },
            ].map(({ src, name, role }) => (
              <div key={name} className="flex flex-col items-center gap-1.5">
                <img src={src} alt={name} className="h-11 w-11 rounded-full object-cover"
                  style={{ border: `2px solid ${C.border}` }} />
                <span className="text-xs font-semibold" style={{ color: C.textPrimary }}>{name}</span>
                <span className="text-[10px]" style={{ color: C.textMuted }}>{role}</span>
              </div>
            ))}
            <div className="flex h-11 w-11 items-center justify-center rounded-full text-xs font-bold"
              style={{ background: C.greenSoft, color: C.greenText, border: `2px solid ${C.green}30` }}>
              +2.4k
            </div>
          </div>
          <p className="text-sm" style={{ color: C.textMuted }}>
            Trusted by support teams across 120+ fintech companies in 38 countries
          </p>
        </div>
      </div>
    </section>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// PRICING — Starter $5/mo · Professional $20/mo · Enterprise Custom
// ═══════════════════════════════════════════════════════════════════════════════
function PricingSection() {
  const [annual, setAnnual] = useState(false);

  const tiers = [
    {
      name: "Starter",
      monthly: 5,
      description: "Perfect for small fintech teams getting started with AI-assisted complaint prioritization.",
      features: [
        "Up to 2,000 tickets / month",
        "3 agent seats",
        "Rule engine + AI scoring",
        "Basic audit log (30-day retention)",
        "Zendesk integration",
        "Email support",
      ],
      cta: "Start Free Trial",
      popular: false,
    },
    {
      name: "Professional",
      monthly: 20,
      description: "For growing compliance-first support operations with full governance workflows.",
      features: [
        "Up to 25,000 tickets / month",
        "15 agent seats",
        "Full scoring engine + guardrails",
        "Immutable audit log (1-year retention)",
        "Supervisor override workflow",
        "Policy versioning",
        "Priority support (4-hour response)",
      ],
      cta: "Start Free Trial",
      popular: true,
    },
    {
      name: "Enterprise",
      monthly: null,
      description: "Dedicated infrastructure and white-glove onboarding for regulated institutions.",
      features: [
        "Unlimited tickets",
        "Unlimited agent seats",
        "Custom rule weight configuration",
        "Dedicated Celery + Redis cluster",
        "Custom Zendesk triggers",
        "SSO / SAML 2.0",
        "Dedicated Customer Success Manager",
        "99.99% uptime guarantee",
      ],
      cta: "Contact Sales",
      popular: false,
    },
  ];

  return (
    <section id="pricing" className="py-24" style={{ borderTop: `1px solid ${C.border}` }}>
      <div className="mx-auto max-w-6xl px-6">
        <div className="mb-14 text-center">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest" style={{ color: C.green }}>Transparent Pricing</p>
          <h2 className="text-4xl font-bold" style={{ color: C.textPrimary }}>Start free. Scale with confidence.</h2>
          <p className="mt-4 text-base" style={{ color: C.textSecondary }}>
            All plans include a 14-day free trial. No credit card required.
          </p>

          {/* Annual toggle */}
          <div className="mt-6 inline-flex items-center gap-3 rounded-full px-4 py-2"
            style={{ background: C.bgCard, border: `1px solid ${C.border}` }}>
            <span className="text-sm" style={{ color: annual ? C.textMuted : C.textPrimary }}>Monthly</span>
            <button
              onClick={() => setAnnual(!annual)}
              className="relative h-6 w-11 rounded-full transition-colors"
              style={{ background: annual ? C.green : C.border }}>
              <span className="absolute top-0.5 h-5 w-5 rounded-full bg-white transition-transform"
                style={{ transform: annual ? "translateX(22px)" : "translateX(2px)" }} />
            </button>
            <span className="text-sm" style={{ color: annual ? C.textPrimary : C.textMuted }}>
              Annual <span className="font-semibold" style={{ color: C.green }}>−20%</span>
            </span>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {tiers.map((tier) => {
            const price = tier.monthly === null ? null
              : annual ? Math.round(tier.monthly * 0.8) : tier.monthly;
            return (
              <div key={tier.name}
                className={`card-lift relative flex flex-col rounded-2xl p-8 ${tier.popular ? "pricing-popular" : ""}`}
                style={{
                  background: tier.popular ? `linear-gradient(145deg, ${C.greenSoft}, ${C.bgCard})` : C.bgCard,
                  border: `1px solid ${tier.popular ? `${C.green}50` : C.border}`,
                }}>
                {tier.popular && (
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 rounded-full px-4 py-1 text-xs font-bold"
                    style={{ background: C.green, color: "#061510" }}>
                    Most Popular
                  </div>
                )}
                <div className="mb-6">
                  <p className="text-sm font-semibold" style={{ color: tier.popular ? C.greenText : C.textMuted }}>
                    {tier.name}
                  </p>
                  <div className="mt-1 flex items-end gap-1">
                    {price !== null ? (
                      <>
                        <span className="text-4xl font-bold" style={{ color: C.textPrimary }}>${price}</span>
                        <span className="mb-1 text-sm" style={{ color: C.textMuted }}>/month</span>
                      </>
                    ) : (
                      <span className="text-4xl font-bold" style={{ color: C.textPrimary }}>Custom</span>
                    )}
                  </div>
                  {annual && price !== null && (
                    <p className="text-xs" style={{ color: C.green }}>
                      Billed ${price * 12}/year · Save ${(tier.monthly! - price) * 12}/yr
                    </p>
                  )}
                  <p className="mt-3 text-sm leading-relaxed" style={{ color: C.textSecondary }}>
                    {tier.description}
                  </p>
                </div>

                <ul className="mb-8 flex-1 space-y-3">
                  {tier.features.map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-sm" style={{ color: C.textSecondary }}>
                      <svg className="mt-0.5 shrink-0" width="14" height="14" viewBox="0 0 14 14" fill="none">
                        <circle cx="7" cy="7" r="6" fill={`${C.green}20`} />
                        <path d="M4.5 7l2 2 3-3" stroke={C.green} strokeWidth="1.4"
                          strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      {f}
                    </li>
                  ))}
                </ul>

                <Link href="/login"
                  className={`${tier.popular ? "btn-green" : "btn-ghost"} flex w-full items-center justify-center rounded-xl py-3 text-sm font-semibold`}
                  style={tier.popular
                    ? { background: C.green, color: "#061510" }
                    : { color: C.textPrimary, border: `1px solid ${C.border}` }}>
                  {tier.cta}
                </Link>
              </div>
            );
          })}
        </div>
        <p className="mt-8 text-center text-sm" style={{ color: C.textMuted }}>
          Need a custom volume plan?{" "}
          <a href="#" className="underline" style={{ color: C.greenText }}>Talk to our team</a>
        </p>
      </div>
    </section>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// SECURITY
// ═══════════════════════════════════════════════════════════════════════════════
function SecuritySection() {
  return (
    <section id="security" className="py-24" style={{ borderTop: `1px solid ${C.border}`, background: C.bgCardAlt }}>
      <div className="mx-auto max-w-6xl px-6">
        <div className="mb-14 text-center">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest" style={{ color: C.green }}>Security & Compliance</p>
          <h2 className="text-4xl font-bold" style={{ color: C.textPrimary }}>Built for regulated environments</h2>
          <p className="mx-auto mt-4 max-w-xl text-base" style={{ color: C.textSecondary }}>
            Complaint text is never logged. Financial thresholds are enforced deterministically.
            Every decision is permanently auditable.
          </p>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: "🔒", title: "SOC 2 Type II",   body: "Annual third-party audit of security, availability, and confidentiality controls." },
            { icon: "🇪🇺", title: "GDPR Article 25", body: "Privacy by design. Complaint text is never logged, stored in transit, or forwarded." },
            { icon: "💳", title: "PCI DSS Level 1",  body: "Cardholder data never touches our infrastructure. Metadata routing only." },
            { icon: "🛡️", title: "ISO 27001",        body: "Certified information security management system covering all production environments." },
          ].map(({ icon, title, body }) => (
            <div key={title} className="card-lift rounded-2xl p-6 text-center"
              style={{ background: C.bgCard, border: `1px solid ${C.border}` }}>
              <div className="mb-4 text-4xl">{icon}</div>
              <p className="mb-2 font-bold" style={{ color: C.textPrimary }}>{title}</p>
              <p className="text-xs leading-relaxed" style={{ color: C.textSecondary }}>{body}</p>
            </div>
          ))}
        </div>
        <div className="mt-10 rounded-2xl p-8" style={{ background: C.bgCard, border: `1px solid ${C.border}` }}>
          <div className="grid gap-8 md:grid-cols-3">
            {[
              { title: "Zero complaint-text logging", body: "Structlog emits metadata only. Subject lines, descriptions, and PII never appear in logs." },
              { title: "Immutable event store",       body: "ScoringEvent rows are append-only. No UPDATE/DELETE access from application code." },
              { title: "AES-256 at rest",             body: "All database volumes encrypted. TLS 1.3 in transit. Keys rotated quarterly." },
            ].map(({ title, body }) => (
              <div key={title} className="flex gap-4">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                  style={{ background: C.greenSoft }}>
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                    <path d="M8 1L14 3.5V7C14 11 11.2 14.6 8 15.5C4.8 14.6 2 11 2 7V3.5L8 1Z"
                      stroke={C.green} strokeWidth="1.4" strokeLinejoin="round" />
                    <path d="M5.5 8l2 2 3-3" stroke={C.green} strokeWidth="1.4"
                      strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
                <div>
                  <p className="mb-1 text-sm font-semibold" style={{ color: C.textPrimary }}>{title}</p>
                  <p className="text-xs leading-relaxed" style={{ color: C.textSecondary }}>{body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// CTA
// ═══════════════════════════════════════════════════════════════════════════════
function CtaSection() {
  return (
    <section className="py-28" style={{ borderTop: `1px solid ${C.border}` }}>
      <div className="mx-auto max-w-4xl px-6 text-center">
        <div className="rounded-3xl p-16" style={{
          background: `linear-gradient(135deg, ${C.greenSoft} 0%, ${C.bgCard} 60%, ${C.bgDeep} 100%)`,
          border: `1px solid ${C.green}35`,
          boxShadow: `0 0 80px ${C.green}12`,
        }}>
          <div className="mb-6 flex justify-center">
            <StackedAvatars srcs={[AV.elena, AV.marcus, AV.aisha, AV.james, AV.priya, AV.carlos]} size={40} />
          </div>
          <p className="mb-2 text-sm font-semibold" style={{ color: C.green }}>
            Join 2,400+ support agents shipping faster
          </p>
          <h2 className="mb-4 text-4xl font-bold leading-tight" style={{ color: C.textPrimary }}>
            Stop letting critical complaints<br />wait in the wrong queue.
          </h2>
          <p className="mb-10 text-lg" style={{ color: C.textSecondary }}>
            Deploy in under 30 minutes. No Zendesk configuration changes required.<br />
            Starts at $5/month. Cancel anytime.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link href="/login" className="btn-green inline-flex items-center gap-2.5 rounded-xl px-10 py-4 text-base font-semibold"
              style={{ background: C.green, color: "#061510" }}>
              Start Free Trial <ArrowRight size={18} />
            </Link>
            <Link href="/dashboard" className="btn-ghost inline-flex items-center gap-2 rounded-xl px-8 py-4 text-base font-medium"
              style={{ color: C.textPrimary, border: `1px solid ${C.borderLight}` }}>
              View Live Dashboard
            </Link>
          </div>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-6 text-xs" style={{ color: C.textMuted }}>
            <span>✓ No credit card required</span>
            <span>✓ SOC 2 Type II certified</span>
            <span>✓ GDPR compliant</span>
            <span>✓ Setup in 30 minutes</span>
          </div>
        </div>
      </div>
    </section>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// FOOTER
// ═══════════════════════════════════════════════════════════════════════════════
function SiteFooter() {
  const cols = [
    { heading: "Product",    links: [{ label: "Dashboard", href: "/dashboard" }, { label: "Tickets", href: "/tickets" }, { label: "Overrides", href: "/overrides" }, { label: "Policies", href: "/policies" }, { label: "Audit Logs", href: "/logs" }] },
    { heading: "Company",   links: [{ label: "About", href: "#" }, { label: "Blog", href: "#" }, { label: "Careers", href: "#" }, { label: "Press", href: "#" }] },
    { heading: "Legal",     links: [{ label: "Privacy Policy", href: "#" }, { label: "Terms of Service", href: "#" }, { label: "Security", href: "#security" }, { label: "DPA", href: "#" }] },
    { heading: "Developers", links: [{ label: "API Docs", href: "/docs" }, { label: "Swagger UI", href: "/docs" }, { label: "Webhooks", href: "#" }, { label: "Changelog", href: "#" }] },
  ];
  return (
    <footer style={{ borderTop: `1px solid ${C.border}`, background: C.bgDeep }}>
      <div className="mx-auto max-w-6xl px-6 py-16">
        <div className="mb-12 grid gap-10 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-1">
            <div className="mb-4 flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl" style={{ background: C.green }}>
                <HexIcon small />
              </div>
              <span className="font-bold" style={{ color: C.textPrimary }}>Response Ledger</span>
            </div>
            <p className="text-sm leading-relaxed" style={{ color: C.textMuted }}>
              Complaint governance infrastructure for regulated fintech support operations.
            </p>
            <div className="mt-4 flex w-fit items-center gap-1.5 rounded-full px-3 py-1.5"
              style={{ background: `${C.green}10`, border: `1px solid ${C.green}25` }}>
              <span className="h-1.5 w-1.5 rounded-full"
                style={{ background: C.green, animation: "pulse-dot 1.4s ease-in-out infinite" }} />
              <span className="text-xs font-semibold" style={{ color: C.greenText }}>All systems operational</span>
            </div>
          </div>
          {cols.map(({ heading, links }) => (
            <div key={heading}>
              <p className="mb-4 text-xs font-semibold uppercase tracking-widest" style={{ color: C.textMuted }}>{heading}</p>
              <ul className="space-y-2.5">
                {links.map(({ label, href }) => (
                  <li key={label}>
                    <Link href={href} className="nav-link text-sm" style={{ color: C.textSecondary }}>{label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="flex flex-col items-center justify-between gap-4 border-t pt-8 sm:flex-row"
          style={{ borderColor: C.border }}>
          <p className="text-xs" style={{ color: C.textMuted }}>
            © 2026 Response Ledger · Complaint Governance Infrastructure · v1.0
          </p>
          <div className="flex items-center gap-2 text-xs" style={{ color: C.textMuted }}>
            <span>Made with</span>
            <span style={{ color: C.red }}>♥</span>
            <span>for fintech compliance teams worldwide</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// SHARED COMPONENTS
// ═══════════════════════════════════════════════════════════════════════════════
function StackedAvatars({ srcs, size = 36 }: { srcs: string[]; size?: number }) {
  return (
    <div className="flex items-center">
      {srcs.map((src, i) => (
        <img key={src} src={src} alt="" style={{
          width: size, height: size, borderRadius: "50%", objectFit: "cover",
          border: `2px solid ${C.bg}`,
          marginLeft: i === 0 ? 0 : -(size * 0.28),
          position: "relative", zIndex: srcs.length - i,
        }} />
      ))}
    </div>
  );
}

function FeatureCard({ icon, title, sub, body, visual }: {
  icon: ReactNode; title: string; sub: string; body: string; visual: ReactNode;
}) {
  return (
    <div className="card-lift flex flex-col rounded-2xl p-6"
      style={{ background: C.bgCard, border: `1px solid ${C.border}` }}>
      <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl" style={{ background: C.greenSoft }}>
        {icon}
      </div>
      <h3 className="mb-1 text-lg font-bold" style={{ color: C.textPrimary }}>{title}</h3>
      <p className="mb-3 text-xs font-semibold" style={{ color: C.green }}>{sub}</p>
      <p className="mb-6 text-sm leading-relaxed" style={{ color: C.textSecondary }}>{body}</p>
      <div className="mt-auto">{visual}</div>
    </div>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <p className="text-2xl font-bold" style={{ color: C.greenText }}>{value}</p>
      <p className="text-xs" style={{ color: C.textMuted }}>{label}</p>
    </div>
  );
}

// ─── Icons ────────────────────────────────────────────────────────────────────
function HexIcon({ small }: { small?: boolean }) {
  const sz = small ? 14 : 20;
  return (
    <svg width={sz} height={sz} viewBox="0 0 20 20" fill="none">
      <path d="M10 2L17.32 6V14L10 18L2.68 14V6L10 2Z" fill="#061510" />
    </svg>
  );
}
function ArrowRight({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      <path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.8"
        strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
function PlayIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <circle cx="8" cy="8" r="7" stroke="currentColor" strokeWidth="1.4" />
      <path d="M6.5 5.5L11 8l-4.5 2.5V5.5Z" fill="currentColor" />
    </svg>
  );
}
function LayersIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
      <path d="M11 2L20 7L11 12L2 7L11 2Z" stroke={C.green} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M2 12L11 17L20 12" stroke={C.green} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
function ShieldIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
      <path d="M11 2L19 5.5V11C19 15.4 15.4 19.3 11 20C6.6 19.3 3 15.4 3 11V5.5L11 2Z"
        stroke={C.green} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M8 11l2 2 4-4" stroke={C.green} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
function CheckCircleIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
      <circle cx="11" cy="11" r="8" stroke={C.green} strokeWidth="1.6" />
      <path d="M7.5 11l2.5 2.5 4.5-4.5" stroke={C.green} strokeWidth="1.6"
        strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
function Star({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 14 14" fill={C.green}>
      <path d="M7 1l1.5 4H13L9.5 7.5 11 12 7 9.5 3 12l1.5-4.5L1 5h4.5L7 1z" />
    </svg>
  );
}
