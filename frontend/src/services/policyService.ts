import { apiClient } from "@/lib/apiClient";
import type {
  PolicyCreateRequest,
  PolicyVersionResponse,
} from "@/types";

export const policyService = {
  async list(): Promise<PolicyVersionResponse[]> {
    const { data } = await apiClient.get<PolicyVersionResponse[]>(
      "/api/v1/policies",
    );
    return data;
  },

  async create(payload: PolicyCreateRequest): Promise<PolicyVersionResponse> {
    const { data } = await apiClient.post<PolicyVersionResponse>(
      "/api/v1/policies",
      payload,
    );
    return data;
  },

  async activate(policyId: string): Promise<PolicyVersionResponse> {
    const { data } = await apiClient.post<PolicyVersionResponse>(
      `/api/v1/policies/${policyId}/activate`,
    );
    return data;
  },
};
