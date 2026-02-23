import type { ReactNode } from "react";

type BadgeVariant = "critical" | "high" | "medium" | "low" | "success" | "warning" | "info" | "neutral";

interface BadgeProps {
  variant?: BadgeVariant;
  children: ReactNode;
  className?: string;
}

const variantStyles: Record<BadgeVariant, string> = {
  critical: "bg-red-100 text-red-700 border-red-200",
  high: "bg-orange-100 text-orange-700 border-orange-200",
  medium: "bg-yellow-100 text-yellow-700 border-yellow-200",
  low: "bg-green-100 text-green-700 border-green-200",
  success: "bg-emerald-100 text-emerald-700 border-emerald-200",
  warning: "bg-amber-100 text-amber-700 border-amber-200",
  info: "bg-blue-100 text-blue-700 border-blue-200",
  neutral: "bg-gray-100 text-gray-700 border-gray-200",
};

export function Badge({
  variant = "neutral",
  children,
  className = "",
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-caption font-medium
        ${variantStyles[variant]} ${className}`}
    >
      {children}
    </span>
  );
}

export function PriorityBadge({
  priority,
}: {
  priority: "critical" | "high" | "medium" | "low";
}) {
  const labels: Record<string, string> = {
    critical: "Critical",
    high: "High",
    medium: "Medium",
    low: "Low",
  };
  return <Badge variant={priority}>{labels[priority]}</Badge>;
}

export function SlaBadge({
  status,
}: {
  status: "within" | "warning" | "breached";
}) {
  const map: Record<string, { variant: BadgeVariant; label: string }> = {
    within: { variant: "success", label: "Within SLA" },
    warning: { variant: "warning", label: "Warning" },
    breached: { variant: "critical", label: "Breached" },
  };
  const { variant, label } = map[status];
  return <Badge variant={variant}>{label}</Badge>;
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, BadgeVariant> = {
    open: "info",
    pending: "warning",
    solved: "success",
    closed: "neutral",
    approved: "success",
    rejected: "critical",
    applied: "success",
  };
  return (
    <Badge variant={map[status] ?? "neutral"}>
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </Badge>
  );
}
