"use client";

import { useState } from "react";

import {
  Card,
  CardHeader,
  PriorityBadge,
  StatusBadge,
  Button,
  PageSpinner,
  Select,
  Modal,
  Table,
  TableHead,
  TableBody,
  TableRow,
  Th,
  Td,
} from "@/components/ui";
import { Textarea } from "@/components/ui/Input";
import { useAuth } from "@/providers/AuthProvider";
import { useOverrides, useApproveOverride, useRejectOverride } from "@/hooks/useOverrides";
import type { OverrideQueryParams, OverrideResponse, OverrideStatus } from "@/types";

const statusOptions = [
  { label: "All Status", value: "" },
  { label: "Pending", value: "pending" },
  { label: "Approved", value: "approved" },
  { label: "Rejected", value: "rejected" },
  { label: "Applied", value: "applied" },
];

export default function OverridesPage() {
  const { user } = useAuth();
  const [filters, setFilters] = useState<OverrideQueryParams>({
    page: 1,
    page_size: 20,
  });
  const { data, isLoading } = useOverrides(filters);
  const approve = useApproveOverride();
  const reject = useRejectOverride();

  const [rejectTarget, setRejectTarget] = useState<OverrideResponse | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  function handleApprove(override: OverrideResponse) {
    approve.mutate({
      overrideId: override.id,
      payload: { approved_by: user?.email ?? "supervisor" },
    });
  }

  function handleReject() {
    if (!rejectTarget || rejectReason.length < 5) return;
    reject.mutate(
      {
        overrideId: rejectTarget.id,
        payload: {
          rejected_by: user?.email ?? "supervisor",
          reason: rejectReason,
        },
      },
      {
        onSuccess: () => {
          setRejectTarget(null);
          setRejectReason("");
        },
      },
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h2 className="text-h3 font-bold text-text-primary">
          Override Approvals
        </h2>
        <Select
          options={statusOptions}
          value={filters.status ?? ""}
          onChange={(e) =>
            setFilters((prev) => ({
              ...prev,
              status: (e.target.value || undefined) as OverrideStatus | undefined,
              page: 1,
            }))
          }
        />
      </div>

      <Card padding={false}>
        <div className="p-6 pb-0">
          <CardHeader title={`${data?.total ?? 0} override requests`} />
        </div>
        {isLoading ? (
          <PageSpinner />
        ) : (
          <Table>
            <TableHead>
              <tr>
                <Th>Ticket</Th>
                <Th>From</Th>
                <Th>To</Th>
                <Th>Justification</Th>
                <Th>Status</Th>
                <Th>Requested By</Th>
                <Th>Date</Th>
                <Th>Actions</Th>
              </tr>
            </TableHead>
            <TableBody>
              {data?.items.map((override) => (
                <TableRow key={override.id}>
                  <Td className="font-medium text-primary">
                    {override.ticket_id}
                  </Td>
                  <Td>
                    <PriorityBadge priority={override.previous_priority} />
                  </Td>
                  <Td>
                    <PriorityBadge priority={override.requested_priority} />
                  </Td>
                  <Td className="max-w-[200px] truncate text-small text-text-secondary">
                    {override.justification}
                  </Td>
                  <Td>
                    <StatusBadge status={override.status} />
                  </Td>
                  <Td className="text-small text-muted">
                    {override.requested_by}
                  </Td>
                  <Td className="text-small text-muted">
                    {new Date(override.created_at).toLocaleDateString()}
                  </Td>
                  <Td>
                    {override.status === "pending" && (
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          onClick={() => handleApprove(override)}
                          loading={approve.isPending}
                        >
                          Approve
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => setRejectTarget(override)}
                        >
                          Reject
                        </Button>
                      </div>
                    )}
                    {override.status !== "pending" && (
                      <span className="text-caption text-muted">—</span>
                    )}
                  </Td>
                </TableRow>
              ))}
              {data?.items.length === 0 && (
                <tr>
                  <Td colSpan={8} className="py-8 text-center text-muted">
                    No override requests found
                  </Td>
                </tr>
              )}
            </TableBody>
          </Table>
        )}
      </Card>

      {/* Reject Modal */}
      <Modal
        open={!!rejectTarget}
        onClose={() => {
          setRejectTarget(null);
          setRejectReason("");
        }}
        title="Reject Override Request"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setRejectTarget(null);
                setRejectReason("");
              }}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={handleReject}
              loading={reject.isPending}
              disabled={rejectReason.length < 5}
            >
              Reject
            </Button>
          </>
        }
      >
        <p className="mb-4 text-small text-text-secondary">
          Rejecting override for ticket{" "}
          <strong>{rejectTarget?.ticket_id}</strong> (
          {rejectTarget?.previous_priority} → {rejectTarget?.requested_priority}
          )
        </p>
        <Textarea
          label="Rejection Reason"
          placeholder="Explain why this override is rejected (min 5 chars)..."
          value={rejectReason}
          onChange={(e) => setRejectReason(e.target.value)}
        />
      </Modal>
    </div>
  );
}
