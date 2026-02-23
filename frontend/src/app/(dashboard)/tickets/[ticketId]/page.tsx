"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";

import {
  Card,
  CardHeader,
  PriorityBadge,
  StatusBadge,
  Button,
  PageSpinner,
  Modal,
  Tabs,
} from "@/components/ui";
import { Table, TableHead, TableBody, TableRow, Th, Td } from "@/components/ui";
import { ScoringBreakdown } from "@/components/features/ScoringBreakdown";
import { OverrideForm } from "@/components/features/OverrideForm";
import { ConversationThread } from "@/components/features/ConversationThread";
import { ReplyComposer } from "@/components/features/ReplyComposer";
import { useTicket, useScoringEvents, useRescore } from "@/hooks/useTickets";
import { useConversation, usePostReply } from "@/hooks/useConversation";

export default function TicketDetailPage() {
  const { ticketId } = useParams<{ ticketId: string }>();
  const { data: ticket, isLoading } = useTicket(ticketId);
  const { data: events } = useScoringEvents(ticketId);
  const rescore = useRescore(ticketId);
  const { data: conversation, isLoading: conversationLoading } = useConversation(ticketId);
  const postReply = usePostReply(ticketId);
  const [overrideOpen, setOverrideOpen] = useState(false);

  if (isLoading || !ticket) return <PageSpinner />;

  return (
    <div className="flex flex-col gap-6">
      {/* Breadcrumb + Actions */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-small">
          <Link
            href="/tickets"
            className="text-muted hover:text-text-primary"
          >
            Tickets
          </Link>
          <span className="text-muted">/</span>
          <span className="font-medium text-text-primary">
            {ticket.ticket_id}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="secondary"
            size="sm"
            loading={rescore.isPending}
            onClick={() => rescore.mutate({ reason: "manual" })}
          >
            Rescore
          </Button>
          <Button size="sm" onClick={() => setOverrideOpen(true)}>
            Request Override
          </Button>
        </div>
      </div>

      {/* Split View */}
      <div className="grid grid-cols-2 gap-6">
        {/* LEFT: Ticket Info */}
        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader title="Ticket Information" />
            {ticket.subject && (
              <div className="mb-4 pb-4 border-b border-gray-100">
                <p className="text-caption text-muted">Subject</p>
                <p className="text-small font-medium text-text-primary">
                  {ticket.subject}
                </p>
              </div>
            )}
            {(ticket.description || conversation?.messages?.[0]?.body) && (
              <div className="mb-4 pb-4 border-b border-gray-100">
                <p className="text-caption text-muted">Description</p>
                <p className="text-small text-text-secondary whitespace-pre-wrap">
                  {ticket.description || conversation?.messages?.[0]?.body}
                </p>
              </div>
            )}
            {(conversation?.messages?.[0]?.author_name || conversation?.messages?.[0]?.created_at) && (
              <div className="mb-4 pb-4 border-b border-gray-100 flex items-center gap-6">
                {conversation?.messages?.[0]?.author_name && (
                  <div>
                    <p className="text-caption text-muted">From</p>
                    <p className="text-small font-medium text-text-primary">
                      {conversation.messages[0].author_name}
                    </p>
                  </div>
                )}
                {conversation?.messages?.[0]?.created_at && (
                  <div>
                    <p className="text-caption text-muted">Sent</p>
                    <p className="text-small text-text-secondary">
                      {new Date(conversation.messages[0].created_at).toLocaleString()}
                    </p>
                  </div>
                )}
              </div>
            )}
            <div className="grid grid-cols-2 gap-y-4 gap-x-6">
              <div>
                <p className="text-caption text-muted">Ticket ID</p>
                <p className="text-small font-medium text-text-primary">
                  {ticket.ticket_id}
                </p>
              </div>
              <div>
                <p className="text-caption text-muted">Status</p>
                <p className="mt-0.5 capitalize text-small text-text-primary">
                  {ticket.status}
                </p>
              </div>
              <div>
                <p className="text-caption text-muted">Priority</p>
                <div className="mt-0.5">
                  <PriorityBadge priority={ticket.priority} />
                </div>
              </div>
              <div>
                <p className="text-caption text-muted">Score</p>
                <p className="text-small font-medium text-text-primary">
                  {ticket.final_score.toFixed(4)}
                </p>
              </div>
              <div>
                <p className="text-caption text-muted">Requester</p>
                <p className="text-small font-medium text-text-primary">
                  {conversation?.messages?.[0]?.author_name || ticket.customer_id || ticket.requester_id || 'Unknown'}
                </p>
              </div>
              <div>
                <p className="text-caption text-muted">Created</p>
                <p className="text-small text-text-secondary">
                  {new Date(ticket.created_at).toLocaleString()}
                </p>
              </div>
            </div>
          </Card>

          {/* Override History */}
          {ticket.override_history.length > 0 && (
            <Card padding={false}>
              <div className="p-6 pb-2">
                <CardHeader title="Override History" />
              </div>
              <Table>
                <TableHead>
                  <tr>
                    <Th>From</Th>
                    <Th>To</Th>
                    <Th>Status</Th>
                    <Th>By</Th>
                  </tr>
                </TableHead>
                <TableBody>
                  {ticket.override_history.map((o) => (
                    <TableRow key={o.id}>
                      <Td>
                        <PriorityBadge priority={o.previous_priority} />
                      </Td>
                      <Td>
                        <PriorityBadge priority={o.requested_priority} />
                      </Td>
                      <Td>
                        <StatusBadge status={o.status} />
                      </Td>
                      <Td className="text-small text-muted">
                        {o.requested_by}
                      </Td>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          )}
        </div>

        {/* RIGHT: Scoring Breakdown & Conversation */}
        <div className="flex flex-col gap-4">
          <Tabs
            tabs={[
              {
                id: "latest",
                label: "Latest Scoring",
                content: ticket.latest_scoring_event ? (
                  <ScoringBreakdown event={ticket.latest_scoring_event} />
                ) : (
                  <p className="py-8 text-center text-muted">
                    No scoring events yet
                  </p>
                ),
              },
              {
                id: "history",
                label: "Scoring History",
                content: (
                  <div className="flex flex-col gap-3 max-h-[600px] overflow-y-auto">
                    {events && events.length > 0 ? (
                      events.map((ev) => (
                        <Card key={ev.id}>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <PriorityBadge priority={ev.priority} />
                              <span className="text-small font-medium">
                                {ev.final_score.toFixed(4)}
                              </span>
                            </div>
                            <span className="text-caption text-muted">
                              {new Date(ev.timestamp).toLocaleString()}
                            </span>
                          </div>
                          {ev.guardrail_applied && (
                            <p className="mt-1 text-caption text-orange-600">
                              Guardrail: {ev.guardrail_reason}
                            </p>
                          )}
                        </Card>
                      ))
                    ) : (
                      <p className="py-8 text-center text-muted">
                        No scoring history
                      </p>
                    )}
                  </div>
                ),
              },
              {
                id: "conversation",
                label: "Conversation",
                content: (
                  <div className="flex flex-col h-[600px]">
                    <div className="flex-1 overflow-y-auto border-b">
                      <ConversationThread
                        messages={conversation?.messages || []}
                        isLoading={conversationLoading}
                      />
                    </div>
                    <ReplyComposer
                      ticketId={ticketId}
                      onSubmit={async (reply) => {
                        await postReply.mutateAsync(reply);
                      }}
                      isLoading={postReply.isPending}
                      agentEmail="agent@test.com"
                    />
                  </div>
                ),
              },
            ]}
          />
        </div>
      </div>

      {/* Override Modal */}
      <Modal
        open={overrideOpen}
        onClose={() => setOverrideOpen(false)}
        title="Request Priority Override"
      >
        <OverrideForm
          ticketId={ticket.ticket_id}
          onSuccess={() => setOverrideOpen(false)}
        />
      </Modal>
    </div>
  );
}
