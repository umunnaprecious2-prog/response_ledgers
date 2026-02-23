interface MetricCardProps {
  label: string;
  value: string | number;
  subtitle?: string;
  trend?: "up" | "down" | "neutral";
  accentColor?: string;
  progressValue?: number;
  progressMax?: number;
  showProgressLabel?: boolean;
  progressSize?: "sm" | "md" | "lg";
  progressVariant?: "linear" | "stacked" | "milestone";
  showStatus?: boolean;
  isLoading?: boolean;
  icon?: React.ReactNode;
}

function getStatusColor(percentage: number): string {
  if (percentage >= 95) return "text-success";
  if (percentage >= 85) return "text-info";
  if (percentage >= 70) return "text-warning";
  return "text-critical";
}

function getProgressBarColor(percentage: number): string {
  if (percentage >= 95) return "bg-gradient-to-r from-success to-success/80";
  if (percentage >= 85) return "bg-gradient-to-r from-info to-info/80";
  if (percentage >= 70) return "bg-gradient-to-r from-warning to-warning/80";
  return "bg-gradient-to-r from-critical to-critical/80";
}

function getStatusBadge(percentage: number): { text: string; className: string } {
  if (percentage >= 95) return { text: "Excellent", className: "bg-success/10 text-success" };
  if (percentage >= 85) return { text: "Good", className: "bg-info/10 text-info" };
  if (percentage >= 70) return { text: "Fair", className: "bg-warning/10 text-warning" };
  return { text: "At Risk", className: "bg-critical/10 text-critical" };
}

export function MetricCard({
  label,
  value,
  subtitle,
  trend,
  accentColor = "bg-primary",
  progressValue,
  progressMax = 100,
  showProgressLabel = true,
  progressSize = "md",
  progressVariant = "linear",
  showStatus = true,
  isLoading = false,
  icon,
}: MetricCardProps) {
  const pct =
    progressValue !== undefined && progressMax > 0
      ? Math.min((progressValue / progressMax) * 100, 100)
      : undefined;

  const progressBarHeight = {
    sm: "h-1.5",
    md: "h-2.5",
    lg: "h-3",
  }[progressSize];

  const statusBadge = pct !== undefined ? getStatusBadge(pct) : null;

  return (
    <div className="rounded-lg border border-border bg-surface p-6 shadow-sm hover:shadow-md transition-all duration-200">
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <div className="flex items-center gap-2">
            {icon && <div className="text-text-secondary">{icon}</div>}
            <p className="text-small font-semibold text-muted uppercase tracking-wide">{label}</p>
          </div>

          <div className="mt-3 flex items-baseline gap-3">
            <span className="text-3xl font-bold leading-tight text-text-primary">{value}</span>
            {trend && (
              <span
                className={`text-small font-medium ${
                  trend === "up"
                    ? "text-success"
                    : trend === "down"
                      ? "text-critical"
                      : "text-muted"
                }`}
              >
                {trend === "up" ? "↑" : trend === "down" ? "↓" : "→"}
              </span>
            )}
          </div>

          {subtitle && <p className="mt-2 text-small text-muted">{subtitle}</p>}
        </div>

        {/* Status Badge */}
        {pct !== undefined && showStatus && statusBadge && (
          <div
            className={`ml-4 flex items-center rounded-full px-3 py-1 text-xs font-semibold ${statusBadge.className}`}
          >
            {statusBadge.text}
          </div>
        )}
      </div>

      {/* Enhanced Progress bar - Zendesk style */}
      {pct !== undefined && (
        <div className="mt-6 space-y-3">
          {/* Progress Label */}
          {showProgressLabel && (
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted uppercase tracking-wide">Progress</span>
              <span className="text-sm font-bold text-text-primary">
                {progressValue} / {progressMax} ({pct.toFixed(0)}%)
              </span>
            </div>
          )}

          {/* Linear Progress Bar (Main variant) */}
          {progressVariant === "linear" && (
            <div
              className="relative w-full overflow-hidden rounded-full bg-border"
              role="progressbar"
              aria-valuenow={Math.round(pct)}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              {isLoading ? (
                <div className="h-2.5 w-full bg-gray-300 animate-pulse" />
              ) : (
                <>
                  <div
                    className={`${progressBarHeight} ${
                      accentColor && !accentColor.startsWith("bg-gradient")
                        ? accentColor
                        : getProgressBarColor(pct)
                    } rounded-full transition-all duration-500 ease-out shadow-sm`}
                    style={{ width: `${pct}%` }}
                  />
                  {/* Shine effect on progress bar */}
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white to-transparent opacity-0 hover:opacity-10 transition-opacity" />
                </>
              )}
            </div>
          )}

          {/* Stacked Progress Bar (Multi-segment) */}
          {progressVariant === "stacked" && (
            <div
              className="flex h-2.5 gap-1 overflow-hidden rounded-full bg-border"
              role="progressbar"
              aria-valuenow={Math.round(pct)}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className={`${
                  accentColor && !accentColor.startsWith("bg-gradient")
                    ? accentColor
                    : getProgressBarColor(pct)
                } rounded-full transition-all duration-500 ease-out`}
                style={{ width: `${pct}%` }}
              />
              <div className="flex-1 bg-border rounded-full" />
            </div>
          )}

          {/* Milestone Progress (Shows Zendesk-style checkpoints) */}
          {progressVariant === "milestone" && (
            <div className="space-y-2">
              <div
                className="relative h-2 w-full overflow-hidden rounded-full bg-border"
                role="progressbar"
                aria-valuenow={Math.round(pct)}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className={`h-full ${
                    accentColor && !accentColor.startsWith("bg-gradient")
                      ? accentColor
                      : getProgressBarColor(pct)
                  } rounded-full transition-all duration-500 ease-out`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              {/* Milestone markers */}
              <div className="flex justify-between text-xs text-muted font-medium">
                <span>0%</span>
                <span>25%</span>
                <span>50%</span>
                <span>75%</span>
                <span>100%</span>
              </div>
            </div>
          )}

          {/* Status bar under progress (optional detail) */}
          <div className="flex items-center justify-between text-xs">
            <span className={`font-semibold ${getStatusColor(pct)}`}>
              {pct >= 95
                ? "All systems optimal"
                : pct >= 85
                  ? "Performance good"
                  : pct >= 70
                    ? "Monitor needed"
                    : "Attention required"}
            </span>
            {pct < 100 && (
              <span className="text-muted">
                {Math.round(progressMax - (progressValue ?? 0))} remaining
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
