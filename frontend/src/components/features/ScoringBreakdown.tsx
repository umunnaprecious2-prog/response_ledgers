import { Card, CardHeader, Badge, PriorityBadge } from "@/components/ui";
import type { ScoringEventResponse } from "@/types";

interface ScoringBreakdownProps {
  event: ScoringEventResponse;
}

export function ScoringBreakdown({ event }: ScoringBreakdownProps) {
  const aiBreakdown = event.ai_breakdown as Record<string, number | string | boolean>;
  const stateMultipliers = event.state_multipliers as Record<string, number>;

  return (
    <div className="flex flex-col gap-4">
      {/* Final Result */}
      <Card>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-caption font-medium text-muted">Final Score</p>
            <p className="text-h2 font-bold text-text-primary">
              {event.final_score.toFixed(4)}
            </p>
          </div>
          <PriorityBadge priority={event.priority} />
        </div>
        {event.guardrail_applied && (
          <div className="mt-3 rounded-md border border-orange-200 bg-orange-50 p-3">
            <p className="text-small font-medium text-orange-700">
              Guardrail Applied
            </p>
            <p className="text-caption text-orange-600">
              {event.guardrail_reason}
            </p>
          </div>
        )}
      </Card>

      {/* Rule Breakdown */}
      <Card>
        <CardHeader title="Rule Breakdown" />
        <div className="flex flex-col gap-2">
          {Object.entries(event.rule_breakdown).map(([rule, weight]) => (
            <div key={rule} className="flex items-center justify-between">
              <span className="text-small text-text-secondary">{rule}</span>
              <span className="text-small font-medium text-text-primary">
                {(weight as number).toFixed(3)}
              </span>
            </div>
          ))}
        </div>
      </Card>

      {/* AI Breakdown */}
      <Card>
        <CardHeader title="AI Adjustment" />
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-small text-text-secondary">
              Raw Adjustment
            </span>
            <span className="text-small font-medium text-text-primary">
              {Number(aiBreakdown.raw_adjustment ?? 0).toFixed(3)}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-small text-text-secondary">
              Capped Adjustment
            </span>
            <span className="text-small font-semibold text-primary">
              {Number(aiBreakdown.capped_adjustment ?? 0).toFixed(3)}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-small text-text-secondary">Confidence</span>
            <span className="text-small font-medium text-text-primary">
              {((Number(aiBreakdown.confidence ?? 0)) * 100).toFixed(0)}%
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-small text-text-secondary">Model</span>
            <span className="text-small text-muted">
              {String(aiBreakdown.model ?? "N/A")}
            </span>
          </div>
          {aiBreakdown.fallback_used && (
            <Badge variant="warning">Fallback Used</Badge>
          )}
        </div>
      </Card>

      {/* State Multipliers */}
      <Card>
        <CardHeader title="State Multipliers" />
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-small text-text-secondary">
              Customer Multiplier
            </span>
            <span className="text-small font-medium text-text-primary">
              {(stateMultipliers.customer_multiplier ?? 1).toFixed(3)}x
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-small text-text-secondary">
              System Multiplier
            </span>
            <span className="text-small font-medium text-text-primary">
              {(stateMultipliers.system_multiplier ?? 1).toFixed(3)}x
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-small text-text-secondary">
              Combined
            </span>
            <span className="text-small font-bold text-text-primary">
              {(stateMultipliers.combined ?? 1).toFixed(3)}x
            </span>
          </div>
        </div>
      </Card>

      {/* Meta */}
      <div className="flex items-center justify-between text-caption text-muted">
        <span>Policy: {event.policy_version_id}</span>
        <span>{new Date(event.timestamp).toLocaleString()}</span>
      </div>
    </div>
  );
}
