"use client";

import {
  Card,
  CardHeader,
  PriorityBadge,
  SlaBadge,
  PageSpinner,
  Table,
  TableHead,
  TableBody,
  TableRow,
  Th,
  Td,
} from "@/components/ui";
import { MetricCard } from "@/components/features/MetricCard";
import { useSlaStatus, useSlaBreaches } from "@/hooks/useSla";

export default function SlaPage() {
  const { data: status, isLoading: statusLoading } = useSlaStatus();
  const { data: breaches, isLoading: breachesLoading } = useSlaBreaches();

  if (statusLoading) return <PageSpinner />;

  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-h3 font-bold text-text-primary">SLA Monitor</h2>

      {/* Summary Cards */}
      {status && (
        <div className="grid grid-cols-4 gap-4">
          <MetricCard
            label="Total Open"
            value={status.total_open}
            accentColor="bg-info"
          />
          <MetricCard
            label="Within SLA"
            value={status.within_sla}
            accentColor="bg-success"
          />
          <MetricCard
            label="Warning"
            value={status.warning}
            accentColor="bg-warning"
          />
          <MetricCard
            label="Breached"
            value={status.breached}
            accentColor="bg-critical"
          />
        </div>
      )}

      {/* Breach Rate */}
      {status && (
        <Card>
          <CardHeader title="SLA Compliance" />
          <div className="flex items-center gap-6">
            <div className="flex-1">
              <div className="h-4 w-full rounded-full bg-neutral-bg">
                <div
                  className="h-4 rounded-full bg-success transition-all"
                  style={{
                    width: `${((1 - status.breach_rate) * 100).toFixed(0)}%`,
                  }}
                />
              </div>
            </div>
            <span className="text-h4 font-bold text-text-primary">
              {((1 - status.breach_rate) * 100).toFixed(1)}%
            </span>
          </div>
          <p className="mt-2 text-caption text-muted">
            {status.breached} of {status.total_open} tickets have breached SLA
            targets
          </p>
        </Card>
      )}

      {/* Breach Table */}
      <Card padding={false}>
        <div className="p-6 pb-0">
          <CardHeader title="SLA Breaches & Warnings" />
        </div>
        {breachesLoading ? (
          <PageSpinner />
        ) : (
          <Table>
            <TableHead>
              <tr>
                <Th>Ticket</Th>
                <Th>Priority</Th>
                <Th>Target (min)</Th>
                <Th>Elapsed (min)</Th>
                <Th>Remaining (min)</Th>
                <Th>Status</Th>
                <Th>First Response</Th>
              </tr>
            </TableHead>
            <TableBody>
              {breaches?.map((entry) => (
                <TableRow
                  key={entry.ticket_id}
                  className={
                    entry.status === "breached" ? "bg-critical-row" : ""
                  }
                >
                  <Td className="font-medium text-primary">
                    {entry.ticket_id}
                  </Td>
                  <Td>
                    <PriorityBadge priority={entry.priority} />
                  </Td>
                  <Td>{entry.sla_target_minutes}</Td>
                  <Td>{entry.elapsed_minutes.toFixed(0)}</Td>
                  <Td
                    className={
                      entry.remaining_minutes <= 0
                        ? "font-medium text-critical"
                        : ""
                    }
                  >
                    {entry.remaining_minutes.toFixed(0)}
                  </Td>
                  <Td>
                    <SlaBadge status={entry.status} />
                  </Td>
                  <Td className="text-muted">
                    {entry.first_response_at
                      ? new Date(entry.first_response_at).toLocaleString()
                      : "Awaiting"}
                  </Td>
                </TableRow>
              ))}
              {(!breaches || breaches.length === 0) && (
                <tr>
                  <Td colSpan={7} className="py-8 text-center text-muted">
                    No SLA breaches or warnings
                  </Td>
                </tr>
              )}
            </TableBody>
          </Table>
        )}
      </Card>
    </div>
  );
}
