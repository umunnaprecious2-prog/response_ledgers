import { apiClient } from "@/lib/apiClient";
import type { SlaBreachEntry, SlaStatusSummary } from "@/types";

export const slaService = {
  async getStatus(): Promise<SlaStatusSummary> {
    const { data } = await apiClient.get<SlaStatusSummary>(
      "/api/v1/sla/status",
    );
    return data;
  },

  async getBreaches(): Promise<SlaBreachEntry[]> {
    const { data } = await apiClient.get<SlaBreachEntry[]>(
      "/api/v1/sla/breaches",
    );
    return data;
  },
};
