import { API_BASE_URL } from './client';
import { api } from './client';

export interface AgentMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AgentToolCall {
  name: string;
  input: unknown;
  output: unknown;
}

export interface AgentChatResponse {
  reply: string;
  toolCalls: AgentToolCall[];
}

export type AgentStreamEvent =
  | { type: 'tool_start'; name: string; input: unknown }
  | { type: 'tool_end'; name: string; output: unknown }
  | { type: 'token'; text: string }
  | { type: 'done'; toolCalls: AgentToolCall[]; reply: string }
  | { type: 'error'; message: string };

interface ChatArgsBase {
  persona: 'diner' | 'waiter' | 'manager';
  restaurantId: string;
  message: string;
  history?: AgentMessage[];
  /** Diner persona: device-bound table. */
  tableId?: string;
  tableName?: string;
}

/**
 * Non-streaming fallback. Kept for completeness.
 */
export async function chat(args: ChatArgsBase): Promise<AgentChatResponse> {
  const res = await api.post<{ data: AgentChatResponse }>('/agent/chat', args);
  return res.data;
}

/**
 * Streaming chat via SSE. Calls onEvent for each event the agent emits.
 * Resolves when the stream closes.
 */
export async function chatStream(args: ChatArgsBase & { onEvent: (e: AgentStreamEvent) => void }): Promise<void> {
  const { persona, restaurantId, message, history, tableId, tableName, onEvent } = args;
  const res = await fetch(`${API_BASE_URL}/agent/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
    body: JSON.stringify({ persona, restaurantId, message, history, tableId, tableName }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Agent stream failed (${res.status}): ${body || res.statusText}`);
  }
  if (!res.body) {
    throw new Error('No response body for stream');
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  // eslint-disable-next-line no-constant-condition
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    // SSE events end in a blank line: "data: ...\n\n"
    let idx;
    while ((idx = buffer.indexOf('\n\n')) >= 0) {
      const raw = buffer.slice(0, idx);
      buffer = buffer.slice(idx + 2);
      const line = raw.trim();
      if (!line.startsWith('data:')) continue;
      const json = line.slice(5).trim();
      if (!json) continue;
      try {
        const event = JSON.parse(json) as AgentStreamEvent;
        onEvent(event);
      } catch {
        // skip malformed line
      }
    }
  }
}
