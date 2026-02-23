import { apiClient } from "@/lib/apiClient";
import type {
  PaginatedTicketList,
  RescoreRequest,
  ScoringEventResponse,
  TaskEnqueuedResponse,
  TicketDetail,
  TicketQueryParams,
} from "@/types";

export const ticketService = {
  async list(params?: TicketQueryParams): Promise<PaginatedTicketList> {
    const { data } = await apiClient.get<PaginatedTicketList>(
      "/api/v1/tickets",
      { params },
    );
    return data;
  },

  async get(ticketId: string): Promise<TicketDetail> {
    const { data } = await apiClient.get<TicketDetail>(
      `/api/v1/tickets/${ticketId}`,
    );
    return data;
  },

  async getScoringEvents(ticketId: string): Promise<ScoringEventResponse[]> {
    const { data } = await apiClient.get<ScoringEventResponse[]>(
      `/api/v1/tickets/${ticketId}/scoring-events`,
    );
    return data;
  },

  async rescore(
    ticketId: string,
    payload: RescoreRequest,
  ): Promise<TaskEnqueuedResponse> {
    const { data } = await apiClient.post<TaskEnqueuedResponse>(
      `/api/v1/tickets/${ticketId}/rescore`,
      payload,
    );
    return data;
  },
};
