/**
 * Conversation Thread Component
 * Displays all messages in a ticket conversation
 */

'use client';

import React from 'react';
import { ConversationMessage } from '@/services/conversationService';

interface ConversationThreadProps {
  messages: ConversationMessage[];
  isLoading?: boolean;
}

export const ConversationThread: React.FC<ConversationThreadProps> = ({
  messages,
  isLoading = false,
}) => {
  if (isLoading) {
    return (
      <div className="space-y-4 p-4">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="animate-pulse">
            <div className="h-4 bg-gray-200 rounded w-24 mb-2"></div>
            <div className="h-20 bg-gray-200 rounded"></div>
          </div>
        ))}
      </div>
    );
  }

  if (!messages || messages.length === 0) {
    return (
      <div className="p-4 text-center text-gray-500">
        No messages yet. Be the first to reply.
      </div>
    );
  }

  return (
    <div className="space-y-4 p-4">
      {messages.map((msg) => (
        <div
          key={msg.id}
          className={`rounded-lg p-3 ${
            msg.is_public
              ? 'bg-blue-50 border-l-4 border-blue-500'
              : 'bg-yellow-50 border-l-4 border-yellow-500'
          }`}
        >
          <div className="flex justify-between items-start mb-2">
            <div className="flex items-center gap-2">
              <span className="font-medium text-sm">
                {msg.author_name || msg.author_id || 'Unknown'}
              </span>
              <span
                className={`text-xs px-2 py-1 rounded ${
                  msg.is_public
                    ? 'bg-blue-100 text-blue-700'
                    : 'bg-yellow-100 text-yellow-700'
                }`}
              >
                {msg.is_public ? 'Public' : 'Internal'}
              </span>
            </div>
            <span className="text-xs text-gray-500">
              {new Date(msg.created_at).toLocaleString()}
            </span>
          </div>
          <p className="text-sm text-gray-700 whitespace-pre-wrap">
            {msg.body}
          </p>
        </div>
      ))}
    </div>
  );
};
