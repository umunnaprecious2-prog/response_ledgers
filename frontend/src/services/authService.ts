import { apiClient } from "@/lib/apiClient";
import type { LoginRequest, LoginResponse } from "@/types";

export const authService = {
  async login(payload: LoginRequest): Promise<LoginResponse> {
    const { data } = await apiClient.post<LoginResponse>(
      "/api/v1/auth/login",
      payload,
    );
    return data;
  },
};
