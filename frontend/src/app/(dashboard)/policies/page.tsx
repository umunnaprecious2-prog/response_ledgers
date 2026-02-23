"use client";

import { useState, type FormEvent } from "react";

import {
  Card,
  CardHeader,
  Badge,
  Button,
  PageSpinner,
  Modal,
  Table,
  TableHead,
  TableBody,
  TableRow,
  Th,
  Td,
} from "@/components/ui";
import { Input } from "@/components/ui";
import { usePolicies, useCreatePolicy, useActivatePolicy } from "@/hooks/usePolicies";
import type { PolicyVersionResponse } from "@/types";

const DEFAULT_RULE_WEIGHTS: Record<string, number> = {
  complaint_severity: 0.25,
  financial_impact: 0.2,
  customer_tier: 0.15,
  regulatory_flag: 0.15,
  repeat_complaint: 0.15,
  channel_urgency: 0.1,
};

export default function PoliciesPage() {
  const { data: policies, isLoading } = usePolicies();
  const createPolicy = useCreatePolicy();
  const activatePolicy = useActivatePolicy();
  const [createOpen, setCreateOpen] = useState(false);
  const [version, setVersion] = useState("");
  const [description, setDescription] = useState("");
  const [weights, setWeights] = useState<Record<string, number>>({
    ...DEFAULT_RULE_WEIGHTS,
  });
  const [selectedPolicy, setSelectedPolicy] = useState<PolicyVersionResponse | null>(null);

  function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!version.trim()) return;
    createPolicy.mutate(
      {
        version: version.trim(),
        description: description.trim() || undefined,
        rule_weights: weights,
      },
      {
        onSuccess: () => {
          setCreateOpen(false);
          setVersion("");
          setDescription("");
          setWeights({ ...DEFAULT_RULE_WEIGHTS });
        },
      },
    );
  }

  if (isLoading) return <PageSpinner />;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h2 className="text-h3 font-bold text-text-primary">
          Policy Versions
        </h2>
        <Button onClick={() => setCreateOpen(true)}>Create Policy</Button>
      </div>

      {/* Policy List */}
      <Card padding={false}>
        <Table>
          <TableHead>
            <tr>
              <Th>Version</Th>
              <Th>Description</Th>
              <Th>Status</Th>
              <Th>Created</Th>
              <Th>Activated</Th>
              <Th>Actions</Th>
            </tr>
          </TableHead>
          <TableBody>
            {policies?.map((policy) => (
              <TableRow
                key={policy.id}
                onClick={() => setSelectedPolicy(policy)}
              >
                <Td className="font-medium text-text-primary">
                  {policy.version}
                </Td>
                <Td className="text-text-secondary">
                  {policy.description ?? "—"}
                </Td>
                <Td>
                  {policy.is_active ? (
                    <Badge variant="success">Active</Badge>
                  ) : (
                    <Badge variant="neutral">Inactive</Badge>
                  )}
                </Td>
                <Td className="text-muted">
                  {new Date(policy.created_at).toLocaleDateString()}
                </Td>
                <Td className="text-muted">
                  {policy.activated_at
                    ? new Date(policy.activated_at).toLocaleString()
                    : "—"}
                </Td>
                <Td>
                  {!policy.is_active && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={(e) => {
                        e.stopPropagation();
                        activatePolicy.mutate(policy.id);
                      }}
                      loading={activatePolicy.isPending}
                    >
                      Activate
                    </Button>
                  )}
                </Td>
              </TableRow>
            ))}
            {(!policies || policies.length === 0) && (
              <tr>
                <Td colSpan={6} className="py-8 text-center text-muted">
                  No policy versions found
                </Td>
              </tr>
            )}
          </TableBody>
        </Table>
      </Card>

      {/* Selected Policy Weight Table */}
      {selectedPolicy && (
        <Card>
          <CardHeader
            title={`Policy ${selectedPolicy.version} — Rule Weights`}
            action={
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelectedPolicy(null)}
              >
                Close
              </Button>
            }
          />
          <div className="grid grid-cols-2 gap-4">
            {Object.entries(selectedPolicy.rule_weights).map(
              ([rule, weight]) => (
                <div
                  key={rule}
                  className="flex items-center justify-between rounded-md border border-border p-3"
                >
                  <span className="text-small text-text-secondary">
                    {rule.replace(/_/g, " ")}
                  </span>
                  <span className="text-small font-semibold text-text-primary">
                    {weight.toFixed(2)}
                  </span>
                </div>
              ),
            )}
          </div>
          {selectedPolicy.guardrail_config && (
            <div className="mt-4">
              <h4 className="mb-2 text-small font-semibold text-text-primary">
                Guardrail Config
              </h4>
              <pre className="rounded-md border border-border bg-neutral-bg p-3 text-caption text-text-secondary">
                {JSON.stringify(selectedPolicy.guardrail_config, null, 2)}
              </pre>
            </div>
          )}
        </Card>
      )}

      {/* Create Policy Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Policy Version"
        maxWidth="max-w-2xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleCreate}
              loading={createPolicy.isPending}
              disabled={!version.trim()}
            >
              Create
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreate} className="flex flex-col gap-4">
          <Input
            label="Version"
            placeholder="e.g. v2.0"
            value={version}
            onChange={(e) => setVersion(e.target.value)}
          />
          <Input
            label="Description"
            placeholder="Optional description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <div>
            <p className="mb-2 text-small font-medium text-text-primary">
              Rule Weights
            </p>
            <div className="grid grid-cols-2 gap-3">
              {Object.entries(weights).map(([rule, weight]) => (
                <div
                  key={rule}
                  className="flex items-center gap-3 rounded-md border border-border p-2"
                >
                  <span className="flex-1 text-caption text-text-secondary">
                    {rule.replace(/_/g, " ")}
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="1"
                    value={weight}
                    onChange={(e) =>
                      setWeights((prev) => ({
                        ...prev,
                        [rule]: parseFloat(e.target.value) || 0,
                      }))
                    }
                    className="w-20 rounded border border-border bg-surface px-2 py-1 text-right text-small
                      focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>
              ))}
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
