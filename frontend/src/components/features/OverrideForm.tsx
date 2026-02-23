"use client";

import { useState, type FormEvent } from "react";

import { Button, Select } from "@/components/ui";
import { Textarea } from "@/components/ui/Input";
import { useAuth } from "@/providers/AuthProvider";
import { useCreateOverride } from "@/hooks/useOverrides";
import type { PriorityLevel } from "@/types";

const priorityOptions = [
  { label: "Critical", value: "critical" },
  { label: "High", value: "high" },
  { label: "Medium", value: "medium" },
  { label: "Low", value: "low" },
];

interface OverrideFormProps {
  ticketId: string;
  onSuccess?: () => void;
}

export function OverrideForm({ ticketId, onSuccess }: OverrideFormProps) {
  const { user } = useAuth();
  const mutation = useCreateOverride();
  const [priority, setPriority] = useState<PriorityLevel>("high");
  const [justification, setJustification] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");

    if (justification.length < 10) {
      setError("Justification must be at least 10 characters");
      return;
    }

    try {
      await mutation.mutateAsync({
        ticket_id: ticketId,
        requested_priority: priority,
        justification,
        requested_by: user?.email ?? "unknown",
      });
      setJustification("");
      onSuccess?.();
    } catch {
      setError("Failed to submit override request");
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <Select
        label="Requested Priority"
        options={priorityOptions}
        value={priority}
        onChange={(e) => setPriority(e.target.value as PriorityLevel)}
      />
      <Textarea
        label="Justification"
        placeholder="Explain why this priority change is needed (min 10 chars)..."
        value={justification}
        onChange={(e) => setJustification(e.target.value)}
        error={error || undefined}
      />
      <Button type="submit" loading={mutation.isPending}>
        Submit Override Request
      </Button>
    </form>
  );
}
