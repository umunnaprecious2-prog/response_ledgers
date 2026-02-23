/**
 * Reply Composer Component
 * Form for agents to reply to tickets
 */

'use client';

import React, { useState } from 'react';
import { ReplyRequest } from '@/services/conversationService';

interface ReplyComposerProps {
  ticketId: string;
  onSubmit: (reply: ReplyRequest) => Promise<void>;
  isLoading?: boolean;
  agentEmail: string;
}

const STATUS_OPTIONS = [
  { value: 'open', label: 'Open' },
  { value: 'pending', label: 'Pending' },
  { value: 'solved', label: 'Solved' },
  { value: 'closed', label: 'Closed' },
];

export const ReplyComposer: React.FC<ReplyComposerProps> = ({
  ticketId,
  onSubmit,
  isLoading = false,
  agentEmail,
}) => {
  const [body, setBody] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [newStatus, setNewStatus] = useState<string | undefined>(undefined);
  const [internalNote, setInternalNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!body.trim()) {
      setError('Reply cannot be empty');
      return;
    }

    if (body.trim().length < 5) {
      setError('Reply must be at least 5 characters');
      return;
    }

    try {
      const reply: ReplyRequest = {
        body: body.trim(),
        public: isPublic,
        new_status: newStatus,
        internal_note: internalNote || undefined,
        replied_by: agentEmail,
      };

      await onSubmit(reply);

      // Reset form on success
      setBody('');
      setInternalNote('');
      setNewStatus(undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to post reply');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="border-t p-4 space-y-4 bg-white">
      <div>
        <label className="block text-sm font-medium mb-2">Reply Type</label>
        <div className="flex gap-4">
          <label className="flex items-center gap-2">
            <input
              type="radio"
              checked={isPublic}
              onChange={() => setIsPublic(true)}
              disabled={isLoading}
              className="rounded"
            />
            <span className="text-sm">Public (customer visible)</span>
          </label>
          <label className="flex items-center gap-2">
            <input
              type="radio"
              checked={!isPublic}
              onChange={() => setIsPublic(false)}
              disabled={isLoading}
              className="rounded"
            />
            <span className="text-sm">Internal note (agents only)</span>
          </label>
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium mb-2">
          Reply Message *
        </label>
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          disabled={isLoading}
          rows={5}
          className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-50"
          placeholder="Enter your reply here..."
        />
        <div className="text-xs text-gray-500 mt-1">
          {body.length}/5000 characters
        </div>
      </div>

      {isPublic && (
        <div>
          <label className="block text-sm font-medium mb-2">
            Optional Internal Note
          </label>
          <textarea
            value={internalNote}
            onChange={(e) => setInternalNote(e.target.value)}
            disabled={isLoading}
            rows={3}
            className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-50"
            placeholder="Internal notes visible only to agents..."
          />
          <div className="text-xs text-gray-500 mt-1">
            {internalNote.length}/1000 characters
          </div>
        </div>
      )}

      <div>
        <label className="block text-sm font-medium mb-2">
          Update Ticket Status (optional)
        </label>
        <select
          value={newStatus || ''}
          onChange={(e) => setNewStatus(e.target.value || undefined)}
          disabled={isLoading}
          className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-50"
        >
          <option value="">-- No status change --</option>
          {STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="flex justify-end gap-2 pt-4">
        <button
          type="button"
          disabled={isLoading}
          className="px-4 py-2 border rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:bg-gray-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isLoading}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:bg-gray-400"
        >
          {isLoading ? 'Posting...' : 'Post Reply'}
        </button>
      </div>
    </form>
  );
};
