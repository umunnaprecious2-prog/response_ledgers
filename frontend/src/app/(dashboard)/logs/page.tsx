"use client";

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
  Input,
} from "@/components/ui";
import { useDecisionLog } from "@/hooks/useDashboard";
import type { DecisionLogQueryParams } from "@/types";

const PAGE_SIZE = 25;

export default function LogsPage() {
  const [params, setParams] = useState<DecisionLogQueryParams>({
    page: 1,
    page_size: PAGE_SIZE,
  });
  const [ticketFilter, setTicketFilter] = useState("");
  const { data, isLoading } = useDecisionLog(params);

  const totalPages = data ? Math.ceil(data.total / PAGE_SIZE) : 1;

  function applyFilter() {
    setParams((prev) => ({
      ...prev,
      ticket_id: ticketFilter.trim() || undefined,
      page: 1,
    }));
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h2 className="text-h3 font-bold text-text-primary">
          Audit / Decision Log
        </h2>
        <div className="flex items-center gap-3">
          <Input
            placeholder="Filter by ticket ID..."
            value={ticketFilter}
            onChange={(e) => setTicketFilter(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") applyFilter();
            }}
          />
          <Button variant="secondary" size="sm" onClick={applyFilter}>
            Filter
          </Button>
        </div>
      </div>

      <Card padding={false}>
        <div className="p-6 pb-0">
          <CardHeader
            title={`${data?.total ?? 0} scoring events`}
            action={
              <span className="text-small text-muted">
                Page {params.page} of {totalPages}
              </span>
            }
          />
        </div>
        {isLoading ? (
          <PageSpinner />
        ) : (
          <>
            <Table>
              <TableHead>
                <tr>
                  <Th>Ticket</Th>
                  <Th>Score</Th>
                  <Th>Priority</Th>
                  <Th>Guardrail</Th>
                  <Th>AI Capped Adj.</Th>
                  <Th>State Mult.</Th>
                  <Th>Policy</Th>
                  <Th>Timestamp</Th>
                </tr>
              </TableHead>
              <TableBody>
                {data?.items.map((event) => {
                  const aiAdj = Number(
                    (event.ai_breakdown as Record<string, unknown>)
                      .capped_adjustment ?? 0,
                  );
                  const combined = Number(
                    (event.state_multipliers as Record<string, unknown>)
                      .combined ?? 1,
                  );
                  return (
                    <TableRow key={event.id}>
                      <Td className="font-medium text-primary">
                        {event.ticket_id}
                      </Td>
                      <Td className="font-medium">
                        {event.final_score.toFixed(4)}
                      </Td>
                      <Td>
                        <PriorityBadge priority={event.priority} />
                      </Td>
                      <Td>
                        {event.guardrail_applied ? (
                          <span
                            className="text-caption text-orange-600"
                            title={event.guardrail_reason ?? ""}
                          >
                            Yes
                          </span>
                        ) : (
                          <span className="text-caption text-muted">No</span>
                        )}
                      </Td>
                      <Td
                        className={
                          aiAdj > 0
                            ? "text-success"
                            : aiAdj < 0
                              ? "text-critical"
                              : "text-muted"
                        }
                      >
                        {aiAdj >= 0 ? "+" : ""}
                        {aiAdj.toFixed(3)}
                      </Td>
                      <Td>{combined.toFixed(3)}x</Td>
                      <Td className="text-caption text-muted">
                        {event.policy_version_id.slice(0, 8)}...
                      </Td>
                      <Td className="text-muted">
                        {new Date(event.timestamp).toLocaleString()}
                      </Td>
                    </TableRow>
                  );
                })}
                {data?.items.length === 0 && (
                  <tr>
                    <Td colSpan={8} className="py-8 text-center text-muted">
                      No scoring events found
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
                disabled={(params.page ?? 1) <= 1}
                onClick={() =>
                  setParams((prev) => ({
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
                disabled={(params.page ?? 1) >= totalPages}
                onClick={() =>
                  setParams((prev) => ({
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
