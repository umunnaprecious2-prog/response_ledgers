import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { ticketService } from "@/services/ticketService";
import type { RescoreRequest, TicketQueryParams } from "@/types";

export function useTickets(params?: TicketQueryParams) {
  return useQuery({
    queryKey: ["tickets", params],
    queryFn: () => ticketService.list(params),
  });
}

export function useTicket(ticketId: string) {
  return useQuery({
    queryKey: ["ticket", ticketId],
    queryFn: () => ticketService.get(ticketId),
    enabled: !!ticketId,
  });
}

export function useScoringEvents(ticketId: string) {
  return useQuery({
    queryKey: ["scoringEvents", ticketId],
    queryFn: () => ticketService.getScoringEvents(ticketId),
    enabled: !!ticketId,
  });
}

export function useRescore(ticketId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: RescoreRequest) =>
      ticketService.rescore(ticketId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["ticket", ticketId] });
      void qc.invalidateQueries({ queryKey: ["scoringEvents", ticketId] });
      void qc.invalidateQueries({ queryKey: ["tickets"] });
    },
  });
}
