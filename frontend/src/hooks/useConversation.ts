/**
 * useConversation Hook
 * Manages ticket conversation fetching and reply posting
 */

'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  conversationService,
  TicketConversation,
  ReplyRequest,
  ReplyResponse,
} from '@/services/conversationService';

export const useConversation = (ticketId: string) => {
  return useQuery({
    queryKey: ['conversation', ticketId],
    queryFn: () => conversationService.getConversation(ticketId),
    enabled: !!ticketId,
  });
};

export const usePostReply = (ticketId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (reply: ReplyRequest) =>
      conversationService.postReply(ticketId, reply),
    onSuccess: () => {
      // Refetch conversation after successful reply
      queryClient.invalidateQueries({
        queryKey: ['conversation', ticketId],
      });
    },
  });
};

