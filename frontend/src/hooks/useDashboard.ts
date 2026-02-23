import { useQuery } from "@tanstack/react-query";

import { dashboardService } from "@/services/dashboardService";
import type { DecisionLogQueryParams } from "@/types";

export function useDashboardMetrics() {
  return useQuery({
    queryKey: ["dashboard", "metrics"],
    queryFn: () => dashboardService.getMetrics(),
    refetchInterval: 30_000,
  });
}

export function usePriorityHeatmap() {
  return useQuery({
    queryKey: ["dashboard", "heatmap"],
    queryFn: () => dashboardService.getPriorityHeatmap(),
    refetchInterval: 30_000,
  });
}

export function useOverrideFeed() {
  return useQuery({
    queryKey: ["dashboard", "overrideFeed"],
    queryFn: () => dashboardService.getOverrideFeed(),
    refetchInterval: 30_000,
  });
}

export function useDecisionLog(params?: DecisionLogQueryParams) {
  return useQuery({
    queryKey: ["dashboard", "decisionLog", params],
    queryFn: () => dashboardService.getDecisionLog(params),
  });
}
