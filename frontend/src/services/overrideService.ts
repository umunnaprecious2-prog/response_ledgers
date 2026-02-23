import { apiClient } from "@/lib/apiClient";
import type {
  OverrideApproval,
  OverrideQueryParams,
  OverrideRejection,
  OverrideRequestCreate,
  OverrideResponse,
  PaginatedOverrideList,
} from "@/types";

export const overrideService = {
  async list(params?: OverrideQueryParams): Promise<PaginatedOverrideList> {
    const { data } = await apiClient.get<PaginatedOverrideList>(
      "/api/v1/overrides",
      { params },
    );
    return data;
  },

  async create(payload: OverrideRequestCreate): Promise<OverrideResponse> {
    const { data } = await apiClient.post<OverrideResponse>(
      "/api/v1/overrides",
      payload,
    );
    return data;
  },

  async approve(
    overrideId: string,
    payload: OverrideApproval,
  ): Promise<OverrideResponse> {
    const { data } = await apiClient.post<OverrideResponse>(
      `/api/v1/overrides/${overrideId}/approve`,
      payload,
    );
    return data;
  },

  async reject(
    overrideId: string,
    payload: OverrideRejection,
  ): Promise<OverrideResponse> {
    const { data } = await apiClient.post<OverrideResponse>(
      `/api/v1/overrides/${overrideId}/reject`,
      payload,
    );
    return data;
  },
};
