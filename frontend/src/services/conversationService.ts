/**
 * Conversation & Reply Service
 * Handles ticket conversation fetching and reply posting
 */

import { apiClient } from '@/lib/apiClient';

export interface ConversationMessage {
  id: string;
  author_id: string | null;
  author_name: string | null;
  is_public: boolean;
  body: string;
  created_at: string;
}

export interface TicketConversation {
  ticket_id: string;
  messages: ConversationMessage[];
  total_messages: number;
  fetched_at: string;
}

export interface ReplyRequest {
  body: string;
  public: boolean;
  new_status?: string;
  internal_note?: string;
  replied_by: string;
}

export interface ReplyResponse {
  success: boolean;
  ticket_id: string;
  message: string;
  comment_id: string | null;
  status_updated: boolean;
  internal_note_added: boolean;
}

export const conversationService = {
  /**
   * Fetch ticket conversation from Zendesk
   */
  async getConversation(ticketId: string): Promise<TicketConversation> {
    const response = await apiClient.get<TicketConversation>(
      `/api/v1/tickets/${ticketId}/conversation`
    );
    return response.data;
  },

  /**
   * Post a reply to a ticket
   */
  async postReply(ticketId: string, reply: ReplyRequest): Promise<ReplyResponse> {
    const response = await apiClient.post<ReplyResponse>(
      `/api/v1/tickets/${ticketId}/reply`,
      reply
    );
    return response.data;
  },
};
