"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { Card, CardHeader, PriorityBadge, PageSpinner } from "@/components/ui";
import { Table, TableHead, TableBody, TableRow, Th, Td } from "@/components/ui";
import { MetricCard } from "@/components/features/MetricCard";
import { useDashboardMetrics, usePriorityHeatmap, useOverrideFeed } from "@/hooks/useDashboard";
import { useTickets } from "@/hooks/useTickets";
import type { TicketSummary, OverrideFeedEntry } from "@/types";

/* ── Donut Chart (pure SVG) ────────────────────── */

interface DonutSegment {
  label: string;
  value: number;
  color: string;
}

function DonutChart({ segments, size = 150 }: { segments: DonutSegment[]; size?: number }) {
  const total = segments.reduce((s, seg) => s + seg.value, 0);
  if (total === 0) return <p className="text-small text-muted">No data</p>;

  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  let cumulative = 0;

  return (
    <div className="flex items-center gap-5">
      <svg width={size} height={size} viewBox="0 0 150 150" className="flex-shrink-0">
        <circle cx="75" cy="75" r={radius} fill="none" stroke="#E5E7EB" strokeWidth="24" />
        {segments.map((seg) => {
          const pct = seg.value / total;
          const dash = pct * circumference;
          const offset = -cumulative * circumference;
          cumulative += pct;
          return (
            <circle
              key={seg.label}
              cx="75"
              cy="75"
              r={radius}
              fill="none"
              stroke={seg.color}
              strokeWidth="24"
              strokeDasharray={`${dash} ${circumference - dash}`}
              strokeDashoffset={offset}
              transform="rotate(-90 75 75)"
              className="transition-all duration-500"
            />
          );
        })}
        <text x="75" y="72" textAnchor="middle" className="text-[1.25rem] font-bold" fill="#111827">
          {total}
        </text>
        <text x="75" y="90" textAnchor="middle" className="text-[0.6rem]" fill="#6B7280">
          Total
        </text>
      </svg>

      <div className="flex flex-col gap-2 min-w-0">
        {segments.map((seg) => {
          const pct = total > 0 ? ((seg.value / total) * 100).toFixed(0) : "0";
          return (
            <div key={seg.label} className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-sm flex-shrink-0" style={{ backgroundColor: seg.color }} />
              <span className="text-caption text-text-secondary truncate">{seg.label}</span>
              <span className="text-caption font-semibold text-text-primary ml-auto">{pct}%</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ── Bar Chart (pure CSS) ──────────────────────── */

function ActivityBarChart({ feed }: { feed: OverrideFeedEntry[] | undefined }) {
  const data = useMemo(() => {
    if (!feed || feed.length === 0) return [];
    const buckets: Record<string, { requested: number; approved: number; rejected: number }> = {};
    for (const entry of feed) {
      const day = new Date(entry.timestamp).toLocaleDateString(undefined, { weekday: "short" });
      if (!buckets[day]) buckets[day] = { requested: 0, approved: 0, rejected: 0 };
      if (entry.action === "requested") buckets[day].requested++;
      else if (entry.action === "approved") buckets[day].approved++;
      else if (entry.action === "rejected") buckets[day].rejected++;
    }
    return Object.entries(buckets).slice(-5).map(([day, counts]) => ({ day, ...counts }));
  }, [feed]);

  if (data.length === 0) {
    return <p className="text-small text-muted">No recent activity</p>;
  }

  const maxVal = Math.max(...data.flatMap((d) => [d.requested, d.approved, d.rejected]), 1);

  return (
    <div className="space-y-3">
      <div className="flex items-end gap-3 justify-around">
        {data.map((d) => (
          <div key={d.day} className="flex flex-col items-center gap-1">
            <div className="flex items-end gap-[3px] h-[72px]">
              <div
                className="w-4 rounded-t bg-[#17494D] transition-all duration-300"
                style={{ height: `${Math.max((d.requested / maxVal) * 72, 3)}px` }}
                title={`Requested: ${d.requested}`}
              />
              <div
                className="w-4 rounded-t bg-[#2563EB] transition-all duration-300"
                style={{ height: `${Math.max((d.approved / maxVal) * 72, 3)}px` }}
                title={`Approved: ${d.approved}`}
              />
              <div
                className="w-4 rounded-t bg-[#DC2626] transition-all duration-300"
                style={{ height: `${Math.max((d.rejected / maxVal) * 72, 3)}px` }}
                title={`Rejected: ${d.rejected}`}
              />
            </div>
            <span className="text-caption text-muted">{d.day}</span>
          </div>
        ))}
      </div>
      <div className="flex items-center gap-4 justify-center pt-1">
        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#17494D]" />
          <span className="text-caption text-muted">Requested</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#2563EB]" />
          <span className="text-caption text-muted">Approved</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#DC2626]" />
          <span className="text-caption text-muted">Rejected</span>
        </div>
      </div>
    </div>
  );
}

/* ── Relative time helper ──────────────────────── */

function relativeTime(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const min = Math.floor(diff / 60_000);
  if (min < 1) return "Just now";
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `${day}d ago`;
  return new Date(dateStr).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/* ── Dashboard Page ────────────────────────────── */

export default function DashboardPage() {
  const { data: metrics, isLoading: metricsLoading } = useDashboardMetrics();
  const { data: heatmap } = usePriorityHeatmap();
  const { data: feed } = useOverrideFeed();
  const { data: tickets, isLoading: ticketsLoading } = useTickets({ page: 1, page_size: 10 });
  const router = useRouter();
  const [refreshing, setRefreshing] = useState(false);

  if (metricsLoading) return <PageSpinner />;

  const openTickets = heatmap?.total ?? 0;
  const ticketsScored = metrics?.total_tickets_scored ?? 0;
  const overrideApprovalPct = (metrics?.override_approval_rate ?? 0) * 100;
  const capacity = Math.max(openTickets * 1.5, 100);

  const donutSegments: DonutSegment[] = heatmap
    ? [
        { label: "Critical", value: heatmap.distribution.critical, color: "#DC2626" },
        { label: "High", value: heatmap.distribution.high, color: "#F59E0B" },
        { label: "Medium", value: heatmap.distribution.medium, color: "#2563EB" },
        { label: "Low", value: heatmap.distribution.low, color: "#1F7A59" },
      ]
    : [];

  const handleRefresh = () => {
    setRefreshing(true);
    setTimeout(() => setRefreshing(false), 800);
  };

  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-h3 font-bold text-text-primary">Dashboard</h2>

      {/* ── Metric Cards ── */}
      <div className="grid grid-cols-3 gap-4">
        <MetricCard
          label="Open tickets"
          value={openTickets}
          accentColor="bg-primary"
          progressValue={openTickets}
          progressMax={capacity}
          showProgressLabel={false}
          showStatus={false}
          progressSize="sm"
        />
        <MetricCard
          label="Tickets Scored"
          value={ticketsScored}
          accentColor="bg-info"
          progressValue={ticketsScored}
          progressMax={Math.max(ticketsScored, openTickets, 1)}
          showProgressLabel={false}
          showStatus={false}
          progressSize="sm"
        />
        <MetricCard
          label="Override Approval"
          value={`${overrideApprovalPct.toFixed(0)}%`}
          accentColor="bg-warning"
          progressValue={overrideApprovalPct}
          progressMax={100}
          showProgressLabel={false}
          showStatus={false}
          progressSize="sm"
        />
      </div>

      {/* ── Main Content: Tickets + Side Charts ── */}
      <div className="grid grid-cols-3 gap-6">
        {/* Recent Tickets */}
        <Card padding={false} className="col-span-2">
          <div className="flex items-center justify-between px-6 pt-5 pb-3">
            <h3 className="text-h4 font-semibold text-text-primary">Recent tickets</h3>
            <button
              onClick={handleRefresh}
              className={`flex h-8 w-8 items-center justify-center rounded-md text-muted hover:bg-row-hover hover:text-text-primary transition-colors ${refreshing ? "animate-spin" : ""}`}
              aria-label="Refresh"
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path d="M14 8A6 6 0 114.8 4.2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                <path d="M10 2l-5 2.5L7.5 7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>

          {ticketsLoading ? (
            <PageSpinner />
          ) : (
            <Table>
              <TableHead>
                <tr>
                  <Th className="w-8 pl-6">
                    <input type="checkbox" className="rounded border-border" disabled />
                  </Th>
                  <Th>ID</Th>
                  <Th>Subject</Th>
                  <Th>Status</Th>
                  <Th>Priority</Th>
                  <Th>Requester</Th>
                  <Th>Last updated</Th>
                </tr>
              </TableHead>
              <TableBody>
                {tickets?.items.map((ticket: TicketSummary) => (
                  <TableRow key={ticket.ticket_id} onClick={() => router.push(`/tickets/${ticket.ticket_id}`)}>
                    <Td className="w-8 pl-6">
                      <input type="checkbox" className="rounded border-border" onClick={(e) => e.stopPropagation()} />
                    </Td>
                    <Td className="font-medium text-primary whitespace-nowrap">{ticket.ticket_id}</Td>
                    <Td className="text-text-secondary max-w-[200px] truncate">
                      {ticket.subject || `Ticket #${ticket.ticket_id}`}
                    </Td>
                    <Td>
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-caption font-medium border ${
                          ticket.status === "open"
                            ? "bg-blue-100 text-blue-700 border-blue-200"
                            : ticket.status === "pending"
                              ? "bg-yellow-100 text-yellow-700 border-yellow-200"
                              : ticket.status === "solved"
                                ? "bg-green-100 text-green-700 border-green-200"
                                : "bg-gray-100 text-gray-700 border-gray-200"
                        }`}
                      >
                        {(ticket.status ?? "open").charAt(0).toUpperCase() + (ticket.status ?? "open").slice(1)}
                      </span>
                    </Td>
                    <Td>
                      <PriorityBadge priority={ticket.priority} />
                    </Td>
                    <Td className="text-text-secondary whitespace-nowrap">{ticket.customer_id ?? "-"}</Td>
                    <Td className="text-muted whitespace-nowrap">
                      {ticket.last_scored_at ? relativeTime(ticket.last_scored_at) : "-"}
                    </Td>
                  </TableRow>
                ))}
                {(!tickets || tickets.items.length === 0) && (
                  <tr>
                    <Td colSpan={7} className="py-10 text-center text-muted">
                      No tickets found
                    </Td>
                  </tr>
                )}
              </TableBody>
            </Table>
          )}
        </Card>

        {/* Side Charts */}
        <div className="flex flex-col gap-6">
          {/* Tickets by Priority (Donut) */}
          <Card>
            <CardHeader title="Tickets by Priority" />
            <DonutChart segments={donutSegments} />
          </Card>

          {/* Override Activity (Bar Chart) */}
          <Card>
            <CardHeader title="Override activity" />
            <ActivityBarChart feed={feed} />
          </Card>
        </div>
      </div>
    </div>
  );
}
