"use client";

import { useState } from "react";
import { useTickets } from "@/hooks/useTickets";

const AV = [
  "https://i.pravatar.cc/150?img=47",
  "https://i.pravatar.cc/150?img=12",
  "https://i.pravatar.cc/150?img=44",
  "https://i.pravatar.cc/150?img=1",
  "https://i.pravatar.cc/150?img=49",
  "https://i.pravatar.cc/150?img=3",
  "https://i.pravatar.cc/150?img=26",
  "https://i.pravatar.cc/150?img=11",
  "https://i.pravatar.cc/150?img=8",
  "https://i.pravatar.cc/150?img=32",
  "https://i.pravatar.cc/150?img=15",
  "https://i.pravatar.cc/150?img=22",
];

const NAMES = [
  "Elena Petrova", "Marcus Chen", "Aisha Kamara", "James Tolu",
  "Priya Sharma", "Carlos Mendez", "Sophia Liu", "Noah Kim",
  "Raj Patel", "Diana Ross", "Victor Osei", "Amara Nwosu",
];

const COMPANIES = [
  "FinCore", "Stripe", "Flutterwave", "Paystack",
  "Wise", "Monzo", "Brex", "Chime",
  "Plaid", "Marqeta", "Rapyd", "Adyen",
];

const TIERS = ["Enterprise", "Professional", "Starter", "Enterprise", "Professional",
               "Starter", "Enterprise", "Professional", "Starter", "Enterprise", "Professional", "Starter"];

const STATUSES: Array<"active" | "at-risk" | "churned"> = [
  "active", "active", "at-risk", "active", "active",
  "churned", "active", "at-risk", "active", "active", "active", "at-risk",
];

const STATUS_STYLE = {
  "active":   { bg: "#00D48C20", color: "#00D48C", label: "Active" },
  "at-risk":  { bg: "#F59E0B20", color: "#F59E0B", label: "At Risk" },
  "churned":  { bg: "#EF444420", color: "#EF4444", label: "Churned" },
};

const PRIORITY_COLOR: Record<string, string> = {
  critical: "#EF4444", high: "#F59E0B", medium: "#3B82F6", low: "#64748B",
};

function makeCustomers() {
  return NAMES.map((name, i) => ({
    id: `CUST-${1000 + i}`,
    name,
    email: `${name.toLowerCase().replace(" ", ".")}@${COMPANIES[i].toLowerCase()}.com`,
    company: COMPANIES[i],
    tier: TIERS[i],
    status: STATUSES[i],
    tickets: Math.floor(Math.random() * 20) + 1,
    lastTicket: `${Math.floor(Math.random() * 24) + 1}h ago`,
    topPriority: (["critical", "high", "medium", "low"] as const)[Math.floor(i / 3)],
    avatar: AV[i],
  }));
}

const CUSTOMERS = makeCustomers();

export default function CustomersPage() {
  const [search, setSearch] = useState("");
  const [tierFilter, setTierFilter] = useState("All");
  const [selected, setSelected] = useState<typeof CUSTOMERS[0] | null>(null);

  const filtered = CUSTOMERS.filter((c) => {
    const matchSearch = c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.company.toLowerCase().includes(search.toLowerCase()) ||
      c.email.toLowerCase().includes(search.toLowerCase());
    const matchTier = tierFilter === "All" || c.tier === tierFilter;
    return matchSearch && matchTier;
  });

  return (
    <div className="flex h-full gap-0">
      {/* Main list */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#1E2D42] bg-[#0F1521] px-6 py-4">
          <div>
            <h1 className="text-xl font-bold text-[#F1F5F9]">Customers</h1>
            <p className="text-sm text-[#64748B]">{CUSTOMERS.length} total · {CUSTOMERS.filter(c => c.status === "at-risk").length} at risk</p>
          </div>
          <div className="flex items-center gap-3">
            <select
              value={tierFilter}
              onChange={(e) => setTierFilter(e.target.value)}
              className="rounded-lg border border-[#1E2D42] bg-[#131929] px-3 py-2 text-sm text-[#94A3B8] outline-none"
            >
              {["All", "Enterprise", "Professional", "Starter"].map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search customers…"
              className="w-56 rounded-lg border border-[#1E2D42] bg-[#131929] px-3 py-2 text-sm text-[#F1F5F9] placeholder-[#64748B] outline-none focus:border-[#00D48C]"
            />
          </div>
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-4 gap-4 border-b border-[#1E2D42] bg-[#0F1521] px-6 py-4">
          {[
            { label: "Total Customers", value: CUSTOMERS.length, color: "#00D48C" },
            { label: "Active",          value: CUSTOMERS.filter(c => c.status === "active").length,   color: "#00D48C" },
            { label: "At Risk",         value: CUSTOMERS.filter(c => c.status === "at-risk").length,  color: "#F59E0B" },
            { label: "Churned",         value: CUSTOMERS.filter(c => c.status === "churned").length,  color: "#EF4444" },
          ].map(({ label, value, color }) => (
            <div key={label} className="rounded-xl border border-[#1E2D42] bg-[#131929] px-4 py-3">
              <p className="text-xs text-[#64748B]">{label}</p>
              <p className="text-2xl font-bold" style={{ color }}>{value}</p>
            </div>
          ))}
        </div>

        {/* Table */}
        <div className="flex-1 overflow-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 z-10 bg-[#0F1521]">
              <tr className="border-b border-[#1E2D42] text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                <th className="px-6 py-3 text-left">Customer</th>
                <th className="px-4 py-3 text-left">Company</th>
                <th className="px-4 py-3 text-left">Tier</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-right">Tickets</th>
                <th className="px-4 py-3 text-left">Top Priority</th>
                <th className="px-4 py-3 text-left">Last Ticket</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => (
                <tr
                  key={c.id}
                  onClick={() => setSelected(selected?.id === c.id ? null : c)}
                  className="cursor-pointer border-b border-[#1E2D42] transition-colors hover:bg-[#131929]"
                  style={{ background: selected?.id === c.id ? "#0A2A1E" : undefined }}
                >
                  <td className="px-6 py-3">
                    <div className="flex items-center gap-3">
                      <img src={c.avatar} alt={c.name}
                        className="h-8 w-8 rounded-full object-cover"
                        style={{ border: `2px solid ${selected?.id === c.id ? "#00D48C" : "#1E2D42"}` }} />
                      <div>
                        <p className="font-medium text-[#F1F5F9]">{c.name}</p>
                        <p className="text-xs text-[#64748B]">{c.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[#94A3B8]">{c.company}</td>
                  <td className="px-4 py-3">
                    <span className="rounded px-2 py-0.5 text-xs font-semibold"
                      style={{
                        background: c.tier === "Enterprise" ? "#A855F720" : c.tier === "Professional" ? "#3B82F620" : "#64748B20",
                        color:      c.tier === "Enterprise" ? "#A855F7"   : c.tier === "Professional" ? "#3B82F6"   : "#64748B",
                      }}>
                      {c.tier}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded px-2 py-0.5 text-xs font-semibold"
                      style={{ background: STATUS_STYLE[c.status].bg, color: STATUS_STYLE[c.status].color }}>
                      {STATUS_STYLE[c.status].label}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-[#F1F5F9]">{c.tickets}</td>
                  <td className="px-4 py-3">
                    <span className="rounded px-2 py-0.5 text-xs font-semibold capitalize"
                      style={{ background: `${PRIORITY_COLOR[c.topPriority]}20`, color: PRIORITY_COLOR[c.topPriority] }}>
                      {c.topPriority}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-[#64748B]">{c.lastTicket}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detail panel */}
      {selected && (
        <div className="w-80 shrink-0 overflow-auto border-l border-[#1E2D42] bg-[#131929]">
          <div className="border-b border-[#1E2D42] px-5 py-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-[#F1F5F9]">Customer Profile</p>
              <button onClick={() => setSelected(null)} className="text-[#64748B] hover:text-[#F1F5F9]">✕</button>
            </div>
          </div>
          <div className="px-5 py-5">
            <div className="mb-5 flex items-center gap-3">
              <img src={selected.avatar} alt={selected.name}
                className="h-14 w-14 rounded-full object-cover"
                style={{ border: "2px solid #00D48C50" }} />
              <div>
                <p className="font-bold text-[#F1F5F9]">{selected.name}</p>
                <p className="text-xs text-[#64748B]">{selected.company}</p>
                <span className="mt-1 inline-block rounded px-2 py-0.5 text-xs font-semibold"
                  style={{ background: STATUS_STYLE[selected.status].bg, color: STATUS_STYLE[selected.status].color }}>
                  {STATUS_STYLE[selected.status].label}
                </span>
              </div>
            </div>

            <div className="mb-4 space-y-2 text-sm">
              {[
                { label: "Email",     value: selected.email },
                { label: "ID",        value: selected.id },
                { label: "Tier",      value: selected.tier },
                { label: "Last Ticket", value: selected.lastTicket },
              ].map(({ label, value }) => (
                <div key={label} className="flex justify-between">
                  <span className="text-[#64748B]">{label}</span>
                  <span className="font-medium text-[#F1F5F9]">{value}</span>
                </div>
              ))}
            </div>

            <div className="mb-4">
              <div className="rounded-lg border border-[#1E2D42] bg-[#0F1521] p-3 text-center">
                <p className="text-xl font-bold text-[#34EFA8]">{selected.tickets}</p>
                <p className="text-xs text-[#64748B]">Total Tickets</p>
              </div>
            </div>

            <div className="rounded-lg border border-[#1E2D42] bg-[#0F1521] p-4">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#64748B]">Top Priority</p>
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full" style={{ background: PRIORITY_COLOR[selected.topPriority] }} />
                <span className="capitalize font-semibold text-[#F1F5F9]">{selected.topPriority}</span>
              </div>
              <div className="mt-2 h-1.5 w-full rounded-full bg-[#1E2D42]">
                <div className="h-full rounded-full" style={{
                  width: selected.topPriority === "critical" ? "90%" : selected.topPriority === "high" ? "65%" : selected.topPriority === "medium" ? "40%" : "15%",
                  background: PRIORITY_COLOR[selected.topPriority],
                }} />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
