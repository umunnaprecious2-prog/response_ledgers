"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import {
  Card,
  CardHeader,
  PriorityBadge,
  PageSpinner,
  Button,
  Table,
  TableHead,
  TableBody,
  TableRow,
  Th,
  Td,
  Select,
} from "@/components/ui";
import { useTickets } from "@/hooks/useTickets";
import type { PriorityLevel, TicketQueryParams } from "@/types";

const priorityOptions = [
  { label: "All Priorities", value: "" },
  { label: "Critical", value: "critical" },
  { label: "High", value: "high" },
  { label: "Medium", value: "medium" },
  { label: "Low", value: "low" },
];

const PAGE_SIZE = 20;

export default function TicketsPage() {
  const [filters, setFilters] = useState<TicketQueryParams>({
    page: 1,
    page_size: PAGE_SIZE,
  });
  const { data, isLoading } = useTickets(filters);
  const router = useRouter();

  const totalPages = data ? Math.ceil(data.total / PAGE_SIZE) : 1;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h2 className="text-h3 font-bold text-text-primary">Tickets</h2>
        <div className="flex items-center gap-3">
          <Select
            options={priorityOptions}
            value={filters.priority ?? ""}
            onChange={(e) =>
              setFilters((prev) => ({
                ...prev,
                priority: (e.target.value || undefined) as PriorityLevel | undefined,
                page: 1,
              }))
            }
          />
        </div>
      </div>

      <Card padding={false}>
        <CardHeader
          title={`${data?.total ?? 0} tickets`}
          action={
            <span className="text-small text-muted">
              Page {filters.page} of {totalPages}
            </span>
          }
        />
        {isLoading ? (
          <PageSpinner />
        ) : (
          <>
            <Table>
              <TableHead>
                <tr>
                  <Th>Ticket ID</Th>
                  <Th>Subject</Th>
                  <Th>Status</Th>
                  <Th>Priority</Th>
                  <Th>Score</Th>
                  <Th>Created</Th>
                </tr>
              </TableHead>
              <TableBody>
                {data?.items.map((ticket) => (
                  <TableRow
                    key={ticket.ticket_id}
                    onClick={() =>
                      router.push(`/tickets/${ticket.ticket_id}`)
                    }
                  >
                    <Td className="font-medium text-primary">
                      {ticket.ticket_id}
                    </Td>
                    <Td className="text-text-secondary max-w-[250px] truncate">
                      {ticket.subject || '-'}
                    </Td>
                    <Td className="capitalize">{ticket.status}</Td>
                    <Td>
                      <PriorityBadge priority={ticket.priority} />
                    </Td>
                    <Td>{ticket.final_score.toFixed(3)}</Td>
                    <Td className="text-muted">
                      {new Date(ticket.created_at).toLocaleDateString()}
                    </Td>
                  </TableRow>
                ))}
                {data?.items.length === 0 && (
                  <tr>
                    <Td colSpan={6} className="py-8 text-center text-muted">
                      No tickets match your filters
                    </Td>
                  </tr>
                )}
              </TableBody>
            </Table>

            {/* Pagination */}
            <div className="flex items-center justify-between border-t border-border px-4 py-3">
              <Button
                variant="secondary"
                size="sm"
                disabled={(filters.page ?? 1) <= 1}
                onClick={() =>
                  setFilters((prev) => ({
                    ...prev,
                    page: (prev.page ?? 1) - 1,
                  }))
                }
              >
                Previous
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={(filters.page ?? 1) >= totalPages}
                onClick={() =>
                  setFilters((prev) => ({
                    ...prev,
                    page: (prev.page ?? 1) + 1,
                  }))
                }
              >
                Next
              </Button>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
