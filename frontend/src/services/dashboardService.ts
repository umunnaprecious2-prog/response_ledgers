import { apiClient } from "@/lib/apiClient";
import type {
  DashboardMetrics,
  OverrideFeedEntry,
  PaginatedDecisionLog,
  PriorityHeatmap,
  DecisionLogQueryParams,
} from "@/types";

export const dashboardService = {
  async getMetrics(): Promise<DashboardMetrics> {
    const { data } = await apiClient.get<DashboardMetrics>(
      "/api/v1/dashboard/metrics",
    );
    return data;
  },

  async getPriorityHeatmap(): Promise<PriorityHeatmap> {
    const { data } = await apiClient.get<PriorityHeatmap>(
      "/api/v1/dashboard/priority-heatmap",
    );
    return data;
  },

  async getOverrideFeed(): Promise<OverrideFeedEntry[]> {
    const { data } = await apiClient.get<OverrideFeedEntry[]>(
      "/api/v1/dashboard/override-feed",
    );
    return data;
  },

  async getDecisionLog(
    params?: DecisionLogQueryParams,
  ): Promise<PaginatedDecisionLog> {
    const { data } = await apiClient.get<PaginatedDecisionLog>(
      "/api/v1/dashboard/decision-log",
      { params },
    );
    return data;
  },
};
