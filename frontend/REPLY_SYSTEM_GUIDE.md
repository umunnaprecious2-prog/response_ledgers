# Response Ledger - Ticket Reply System Integration Guide

## Overview

Response Ledger now supports agents replying to tickets directly from the dashboard, including conversation history fetching and ticket status updates.

## Frontend Components

### 1. **ConversationThread Component**
- **Location:** `src/components/features/ConversationThread.tsx`
- **Props:**
  - `messages: ConversationMessage[]` - Array of conversation messages
  - `isLoading?: boolean` - Loading state indicator
- **Features:**
  - Chronological message display
  - Public/internal message distinction with color coding
  - Author name and timestamp
  - Message body with whitespace preservation

### 2. **ReplyComposer Component**
- **Location:** `src/components/features/ReplyComposer.tsx`
- **Props:**
  - `ticketId: string` - Ticket ID
  - `onSubmit: (reply: ReplyRequest) => Promise<void>` - Submit handler
  - `isLoading?: boolean` - Loading state
  - `agentEmail: string` - Agent email for audit trail
- **Features:**
  - Public reply / Internal note toggle
  - Optional status change selector
  - Optional internal note field (when posting public reply)
  - Character count indicators
  - Form validation and error display

### 3. **useConversation Hook**
- **Location:** `src/hooks/useConversation.ts`
- **Functions:**
  - `useConversation(ticketId)` - Fetch conversation thread (React Query)
  - `usePostReply(ticketId)` - Post reply mutation (React Query)
- **Usage:**
  ```typescript
  const { data: conversation, isLoading } = useConversation(ticketId);
  const postReply = usePostReply(ticketId);
  ```

### 4. **conversationService**
- **Location:** `src/services/conversationService.ts`
- **API Methods:**
  - `getConversation(ticketId)` - Fetch Zendesk thread
  - `postReply(ticketId, reply)` - Post reply to ticket

## Ticket Detail Page Integration

The ticket detail page (`src/app/(dashboard)/tickets/[ticketId]/page.tsx`) now includes:

### Three Tabs:
1. **Latest Scoring** - Current scoring breakdown
2. **Scoring History** - Historical scoring events
3. **Conversation** - Zendesk thread + reply composer

### Conversation Tab Features:
- Scrollable message area (max 600px height)
- Live conversation loading from Zendesk
- Reply form below conversation
- Status: Shows loading state while fetching

## Data Flow

```
Ticket Detail Page
  ├── useConversation(ticketId)
  │   └── conversationService.getConversation()
  │       └── GET /api/v1/tickets/{ticketId}/conversation
  │
  └── usePostReply(ticketId)
      └── conversationService.postReply(reply)
          └── POST /api/v1/tickets/{ticketId}/reply
```

## API Contracts

### GET /api/v1/tickets/{ticketId}/conversation
**Response:**
```json
{
  "ticket_id": "5",
  "messages": [
    {
      "id": "comment-123",
      "author_id": "user@example.com",
      "author_name": "John Doe",
      "is_public": true,
      "body": "This is a public message",
      "created_at": "2026-02-12T12:00:00Z"
    }
  ],
  "total_messages": 2,
  "fetched_at": "2026-02-12T12:30:00Z"
}
```

### POST /api/v1/tickets/{ticketId}/reply
**Request:**
```json
{
  "body": "This is my reply",
  "public": true,
  "new_status": "pending",
  "internal_note": "Customer marked as urgent",
  "replied_by": "agent@example.com"
}
```

**Response:**
```json
{
  "success": true,
  "ticket_id": "5",
  "message": "Reply posted successfully",
  "comment_id": "comment-456",
  "status_updated": true,
  "internal_note_added": true
}
```

## Error Handling

- **404 Not Found:** Ticket not found in local database
- **503 Service Unavailable:** Zendesk API unavailable (shows retry message)
- **Validation Errors:** Message too short, status invalid

## Authentication

The reply composer uses the agent email from the authentication context. Ensure your auth provider exposes `agentEmail`:

```typescript
const { user } = useAuth();
<ReplyComposer agentEmail={user?.email} ... />
```

## Styling

Components use Tailwind CSS with the existing design token system:
- Blue: Public messages (customer visible)
- Yellow: Internal notes (agent only)
- Consistent spacing, typography via design tokens

## Testing

Test the integration:
1. Navigate to any ticket in `/tickets`
2. Click on a ticket to view detail page
3. Switch to "Conversation" tab
4. View messages fetched from Zendesk
5. Compose and submit a reply
6. Verify message appears and status updates (if selected)

## Troubleshooting

### Conversation not loading
- Check backend is running (`http://localhost:8000`)
- Verify Zendesk credentials in `.env`
- Check browser console for API errors

### Reply not posting
- Ensure message is at least 5 characters
- Check agent email is set correctly
- Verify new_status (if provided) is valid: open, pending, solved, closed

### Missing components
- Verify all files created in correct locations
- Check imports in ticket detail page
- Clear Next.js cache: `npm run build && npm run dev`
