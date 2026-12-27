import 'server-only';
import {z} from 'zod';

// Visitor↔owner chat payloads. The RPCs (yn_place_thread_open,
// yn_place_thread_messages, yn_place_message_send, yn_owner_threads) are
// SECURITY DEFINER and re-check participation on every call; these schemas
// only validate the shapes before they reach the browser.

export type ChatMessage = {
  id: string;
  sender_role: 'visitor' | 'owner' | 'admin';
  body: string;
  created_at: string;
};

export type OwnerThread = {
  thread_id: string;
  place_id: string;
  place_name: string;
  visitor_email: string | null;
  last_body: string | null;
  last_at: string | null;
  updated_at: string;
  unread_count: number;
};

export const messagesPayload = z.array(z.object({
  id: z.string().uuid(),
  sender_role: z.enum(['visitor', 'owner', 'admin']),
  body: z.string().min(1).max(1000),
  created_at: z.string(),
})).max(200);

export const ownerThreadsPayload = z.array(z.object({
  thread_id: z.string().uuid(),
  place_id: z.string().uuid(),
  place_name: z.string(),
  visitor_email: z.string().nullable(),
  last_body: z.string().nullable(),
  last_at: z.string().nullable(),
  updated_at: z.string(),
  unread_count: z.number().int().min(0),
})).max(100);
