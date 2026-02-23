/* ─────────────────────────────────────────────
 * Response Ledger — Frontend Type Definitions
 * Aligned with backend Pydantic v2 schemas
 * ───────────────────────────────────────────── */

// ── Enums ──────────────────────────────────────

export type PriorityLevel = "critical" | "high" | "medium" | "low";

export type OverrideStatus = "pending" | "approved" | "rejected" | "applied";

export type SlaStatus = "within" | "warning" | "breached";

export type RescoreReason = "manual" | "policy_change" | "state_update" | "escalation";

export type OverrideAction = "requested" | "approved" | "rejected" | "applied";

// ── Auth ───────────────────────────────────────

export interface LoginRequest {
  email: string;
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
  user_email: string;
}

export interface AuthUser {
  email: string;
  token: string;
}

// ── Health ──────────────────────────────────────

export interface HealthResponse {
  status: string;
  version: string;
  database?: string;
  redis?: string;
}

// ── Webhook ────────────────────────────────────

export interface WebhookAcceptedResponse {
  status: "accepted";
  task_id: string;
}

export interface TaskEnqueuedResponse {
  status: "enqueued";
  task_id: string;
}

// ── Scoring ────────────────────────────────────

export interface AIBreakdown {
  raw_adjustment: number;
  capped_adjustment: number;
  confidence: number;
  model: string;
  fallback_used: boolean;
}

export interface StateMultipliers {
  customer_multiplier: number;
  system_multiplier: number;
  combined: number;
}

export interface ScoringEventResponse {
  id: string;
  ticket_id: string;
  policy_version_id: string;
  rule_breakdown: Record<string, number>;
  ai_breakdown: Record<string, number | string | boolean>;
  state_multipliers: Record<string, number>;
  guardrail_applied: boolean;
  guardrail_reason: string | null;
  final_score: number;
  priority: PriorityLevel;
  timestamp: string;
}

export interface RescoreRequest {
  reason: RescoreReason;
}

// ── Tickets ────────────────────────────────────

export interface TicketSummary {
  ticket_id: string;
  subject: string | null;
  priority: PriorityLevel;
  final_score: number;
  status: string;
  customer_id: string | null;
  sla_status: SlaStatus | null;
  created_at: string;
  last_scored_at: string | null;
}

export interface SlaDetail {
  ticket_id: string;
  priority: PriorityLevel;
  sla_target_minutes: number;
  elapsed_minutes: number;
  remaining_minutes: number;
  status: SlaStatus;
  first_response_at: string | null;
}

export interface TicketDetail extends TicketSummary {
  description: string | null;
  requester_id: string | null;
  latest_scoring_event: ScoringEventResponse | null;
  override_history: OverrideResponse[];
  sla_detail: SlaDetail | null;
}

export interface PaginatedTicketList {
  items: TicketSummary[];
  total: number;
  page: number;
  page_size: number;
}

// ── Overrides ──────────────────────────────────

export interface OverrideRequestCreate {
  ticket_id: string;
  requested_priority: PriorityLevel;
  justification: string;
  requested_by: string;
}

export interface OverrideResponse {
  id: string;
  ticket_id: string;
  previous_priority: PriorityLevel;
  requested_priority: PriorityLevel;
  justification: string;
  status: OverrideStatus;
  is_downgrade: boolean;
  requested_by: string;
  approved_by: string | null;
  rejection_reason: string | null;
  created_at: string;
  resolved_at: string | null;
}

export interface OverrideApproval {
  approved_by: string;
}

export interface OverrideRejection {
  rejected_by: string;
  reason: string;
}

export interface PaginatedOverrideList {
  items: OverrideResponse[];
  total: number;
  page: number;
  page_size: number;
}

// ── Policies ───────────────────────────────────

export interface GuardrailConfig {
  prevent_critical_downgrade: boolean;
  financial_threshold: number;
  regulatory_keywords: string[];
}

export interface PolicyCreateRequest {
  version: string;
  description?: string;
  rule_weights: Record<string, number>;
  guardrail_config?: GuardrailConfig;
}

export interface PolicyVersionResponse {
  id: string;
  version: string;
  description: string | null;
  rule_weights: Record<string, number>;
  guardrail_config: Record<string, unknown> | null;
  is_active: boolean;
  created_at: string;
  activated_at: string | null;
}

// ── SLA ────────────────────────────────────────

export interface SlaStatusSummary {
  total_open: number;
  within_sla: number;
  warning: number;
  breached: number;
  breach_rate: number;
}

export interface SlaBreachEntry {
  ticket_id: string;
  priority: PriorityLevel;
  sla_target_minutes: number;
  elapsed_minutes: number;
  remaining_minutes: number;
  status: SlaStatus;
  first_response_at: string | null;
}

// ── Dashboard ──────────────────────────────────

export interface PriorityHeatmap {
  distribution: {
    critical: number;
    high: number;
    medium: number;
    low: number;
  };
  total: number;
  timestamp: string;
}

export interface OverrideFeedEntry {
  override_id: string;
  ticket_id: string;
  action: OverrideAction;
  previous_priority: PriorityLevel | null;
  new_priority: PriorityLevel | null;
  actor: string;
  timestamp: string;
}

export interface DashboardMetrics {
  avg_first_response_minutes: number;
  total_tickets_scored: number;
  total_overrides: number;
  override_approval_rate: number;
  ai_fallback_rate: number;
  sla_compliance_rate: number;
  tickets_by_priority: Record<PriorityLevel, number>;
}

export interface PaginatedDecisionLog {
  items: ScoringEventResponse[];
  total: number;
  page: number;
  page_size: number;
}

// ── Error ──────────────────────────────────────

export interface ErrorResponse {
  detail: string;
}

// ── Query Params ───────────────────────────────

export interface TicketQueryParams {
  priority?: PriorityLevel;
  status?: string;
  sla_breach?: boolean;
  page?: number;
  page_size?: number;
}

export interface OverrideQueryParams {
  status?: OverrideStatus;
  page?: number;
  page_size?: number;
}

export interface DecisionLogQueryParams {
  ticket_id?: string;
  from_timestamp?: string;
  to_timestamp?: string;
  page?: number;
  page_size?: number;
}
