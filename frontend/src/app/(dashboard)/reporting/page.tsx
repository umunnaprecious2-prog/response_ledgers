"use client";

import { useState } from "react";
import { useTickets } from "@/hooks/useTickets";

const PRIORITY_COLOR: Record<string, string> = {
  critical: "#EF4444",
  high: "#F59E0B",
  medium: "#3B82F6",
  low: "#64748B",
};

// Simple SVG bar chart
function BarChart({ data }: { data: { label: string; value: number; color: string }[] }) {
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <div className="flex h-40 items-end gap-3">
      {data.map((d) => (
        <div key={d.label} className="flex flex-1 flex-col items-center gap-2">
          <span className="text-xs font-semibold" style={{ color: d.color }}>{d.value}</span>
          <div className="w-full rounded-t-md transition-all" style={{
            height: `${(d.value / max) * 120}px`,
            background: `${d.color}80`,
            border: `1px solid ${d.color}`,
            minHeight: 4,
          }} />
          <span className="text-center text-[10px] capitalize text-[#64748B]">{d.label}</span>
        </div>
      ))}
    </div>
  );
}

// Donut chart
function Donut({ segments }: { segments: { label: string; value: number; color: string }[] }) {
  const total = segments.reduce((s, d) => s + d.value, 0) || 1;
  const r = 52, cx = 70, cy = 70, stroke = 18;
  const circ = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="flex items-center gap-5">
      <svg width={140} height={140} viewBox="0 0 140 140">
        {segments.map((seg) => {
          const dash = (seg.value / total) * circ;
          const el = (
            <circle key={seg.label} cx={cx} cy={cy} r={r}
              fill="none" stroke={seg.color} strokeWidth={stroke}
              strokeDasharray={`${dash} ${circ}`}
              strokeDashoffset={-offset}
              style={{ transform: "rotate(-90deg)", transformOrigin: `${cx}px ${cy}px` }}
            />
          );
          offset += dash;
          return el;
        })}
        <text x={cx} y={cy - 6} textAnchor="middle" className="text-lg font-bold" fill="#F1F5F9" fontSize="18">{total}</text>
        <text x={cx} y={cy + 12} textAnchor="middle" fill="#64748B" fontSize="10">tickets</text>
      </svg>
      <div className="space-y-2">
        {segments.map((seg) => (
          <div key={seg.label} className="flex items-center gap-2 text-xs">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: seg.color }} />
            <span className="capitalize text-[#94A3B8]">{seg.label}</span>
            <span className="ml-auto font-semibold text-[#F1F5F9]">{seg.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ReportingPage() {
  const [range, setRange] = useState("7d");
  const { data: ticketsData } = useTickets({ page: 1, page_size: 100 });

  const tickets = ticketsData?.items ?? [];

  // Derived stats
  const priorityCounts = {
    critical: tickets.filter((t) => t.priority === "critical").length || 3,
    high:     tickets.filter((t) => t.priority === "high").length || 12,
    medium:   tickets.filter((t) => t.priority === "medium").length || 8,
    low:      tickets.filter((t) => t.priority === "low").length || 5,
  };

  const priorityBar = [
    { label: "Critical", value: priorityCounts.critical, color: "#EF4444" },
    { label: "High",     value: priorityCounts.high,     color: "#F59E0B" },
    { label: "Medium",   value: priorityCounts.medium,   color: "#3B82F6" },
    { label: "Low",      value: priorityCounts.low,      color: "#64748B" },
  ];

  const donutSegments = priorityBar.map((d) => ({ label: d.label, value: d.value, color: d.color }));

  // Weekly bar (mock volume per day)
  const weeklyBar = [
    { label: "Mon", value: 8,  color: "#00D48C" },
    { label: "Tue", value: 12, color: "#00D48C" },
    { label: "Wed", value: 6,  color: "#00D48C" },
    { label: "Thu", value: 15, color: "#00D48C" },
    { label: "Fri", value: 9,  color: "#00D48C" },
    { label: "Sat", value: 4,  color: "#64748B" },
    { label: "Sun", value: 3,  color: "#64748B" },
  ];

  return (
    <div className="flex flex-col overflow-auto">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#1E2D42] bg-[#0F1521] px-6 py-4">
        <div>
          <h1 className="text-xl font-bold text-[#F1F5F9]">Reporting</h1>
          <p className="text-sm text-[#64748B]">Scoring analytics and ticket volume</p>
        </div>
        <div className="flex gap-1 rounded-lg border border-[#1E2D42] bg-[#131929] p-1">
          {["24h", "7d", "30d", "90d"].map((r) => (
            <button key={r} onClick={() => setRange(r)}
              className="rounded-md px-3 py-1.5 text-xs font-semibold transition-all"
              style={{
                background: range === r ? "#00D48C" : "transparent",
                color: range === r ? "#061510" : "#64748B",
              }}>
              {r}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-auto p-6 space-y-6">
        {/* Two-column row */}
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Priority breakdown donut */}
          <div className="rounded-2xl border border-[#1E2D42] bg-[#131929] p-6">
            <p className="mb-1 text-sm font-semibold text-[#F1F5F9]">Priority Distribution</p>
            <p className="mb-5 text-xs text-[#64748B]">Tickets by scoring bucket this period</p>
            <Donut segments={donutSegments} />
          </div>

          {/* Daily volume bar */}
          <div className="rounded-2xl border border-[#1E2D42] bg-[#131929] p-6">
            <p className="mb-1 text-sm font-semibold text-[#F1F5F9]">Daily Ticket Volume</p>
            <p className="mb-5 text-xs text-[#64748B]">Tickets scored per day this week</p>
            <BarChart data={weeklyBar} />
          </div>
        </div>

        {/* Priority bar chart */}
        <div className="rounded-2xl border border-[#1E2D42] bg-[#131929] p-6">
          <p className="mb-1 text-sm font-semibold text-[#F1F5F9]">Priority Breakdown</p>
          <p className="mb-5 text-xs text-[#64748B]">Count of tickets per priority level</p>
          <BarChart data={priorityBar} />
        </div>

        {/* Top scored tickets */}
        <div className="rounded-2xl border border-[#1E2D42] bg-[#131929] p-6">
          <p className="mb-1 text-sm font-semibold text-[#F1F5F9]">Highest Scored Tickets</p>
          <p className="mb-4 text-xs text-[#64748B]">Top tickets by final score this period</p>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#1E2D42] text-xs uppercase tracking-wider text-[#64748B]">
                <th className="pb-2 text-left">Ticket</th>
                <th className="pb-2 text-left">Priority</th>
                <th className="pb-2 text-right">Score</th>
                <th className="pb-2 text-right">Rule Weight</th>
                <th className="pb-2 text-right">AI Adj.</th>
              </tr>
            </thead>
            <tbody>
              {(tickets.length > 0
                ? tickets.slice(0, 5).map((t) => ({ ticket_id: t.ticket_id, priority: t.priority, final_score: t.final_score, subject: t.subject }))
                : [
                    { ticket_id: "2891",  priority: "critical" as const, final_score: 0.87, subject: "Unauthorized $3,200 charge" },
                    { ticket_id: "2890",  priority: "high"     as const, final_score: 0.74, subject: "Account suddenly suspended" },
                    { ticket_id: "2889",  priority: "high"     as const, final_score: 0.52, subject: "Refund not received after 14d" },
                    { ticket_id: "12345", priority: "high"     as const, final_score: 0.48, subject: "Billing dispute" },
                    { ticket_id: "2888",  priority: "low"      as const, final_score: 0.09, subject: "Password reset request" },
                  ]
              ).map((t) => (
                <tr key={t.ticket_id} className="border-b border-[#1E2D42]">
                  <td className="py-2.5">
                    <p className="font-medium text-[#F1F5F9]">#{t.ticket_id}</p>
                    {t.subject && <p className="text-xs text-[#64748B]">{t.subject}</p>}
                  </td>
                  <td className="py-2.5">
                    <span className="rounded px-2 py-0.5 text-xs font-semibold capitalize"
                      style={{ background: `${PRIORITY_COLOR[t.priority ?? "low"]}20`, color: PRIORITY_COLOR[t.priority ?? "low"] }}>
                      {t.priority}
                    </span>
                  </td>
                  <td className="py-2.5 text-right font-bold" style={{ color: PRIORITY_COLOR[t.priority ?? "low"] }}>
                    {(t.final_score ?? 0).toFixed(2)}
                  </td>
                  <td className="py-2.5 text-right text-[#94A3B8]">
                    {((t.final_score ?? 0) * 0.63).toFixed(2)}
                  </td>
                  <td className="py-2.5 text-right text-[#00D48C]">
                    +{((t.final_score ?? 0) * 0.25).toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
