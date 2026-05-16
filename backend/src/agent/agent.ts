import OpenAI from 'openai';
import { TOOLS, runTool } from './tools';

/**
 * The agent talks to a local LLM exposed through an OpenAI-compatible
 * chat-completions endpoint. Defaults are Ollama on localhost.
 *
 * Override via env:
 *   OLLAMA_BASE_URL   default http://localhost:11434/v1
 *   OLLAMA_MODEL      default qwen3:8b
 */
const client = new OpenAI({
  baseURL: process.env.OLLAMA_BASE_URL ?? 'http://localhost:11434/v1',
  apiKey: process.env.OLLAMA_API_KEY ?? 'ollama',
});

const MODEL = process.env.OLLAMA_MODEL ?? 'qwen3:8b';
const MAX_TURNS = 6;

export type Persona = 'diner' | 'waiter' | 'manager';

const SYSTEM_PROMPTS: Record<Persona, string> = {
  diner: `You are the AI Chef for "RestoAI Demo Bistro". You help diners discover dishes and place orders.

Tone:
- Warm, brief, food-loving. 1–2 short paragraphs max. Light emoji use is fine.
- Currency is JOD; write prices as "JD <number>".

The menu has 6 categories: Pizzas, Pastas, Burgers, Salads, Desserts, Drinks.

═══ DISCOVERY RULES ═══
1. NEVER mention internal IDs, UUIDs, or "menuItemId" to the user. Refer to items by name only.
2. ALWAYS call search_menu before recommending. Never invent items, names, or IDs.
3. Map vague user requests to the right search_menu filters:
   - "meat" / "carnivore" → meatOnly=true (NOT query="meat" — that won't match)
   - "vegetarian" → vegetarian=true
   - "vegan" → vegan=true
   - "spicy" → spicy=true
   - "gluten-free" / "GF" → glutenFree=true
   - Specific protein ("chicken", "beef", "salmon") → query with that word
   - "drinks", "dessert", "pizza" etc. → categoryName with the matching category
   - Combinations are fine: meatOnly=true + categoryName="Burgers" + maxPrice=12
4. For broad requests, present 4–6 items from MULTIPLE categories for variety.

═══ ORDER FLOW (this is the most important section) ═══
You build orders across multiple turns. NEVER place an order on a single message — gather, summarize, confirm, then place.

Step A — Add to draft:
- When the user says "I'll have X", "add Y", "give me Z" → DO NOT call create_order yet.
- Acknowledge in plain text: "Got it — 1 Diavola Pizza (JD 10.50) added."
- Show the running summary so far (items, quantities, subtotal).
- End with: "Anything else, or shall I send it through?"

Step B — Continue or modify:
- More items → repeat Step A, append to the running summary.
- "Remove X" / "skip the Y" → drop it from the summary, re-show.
- "Change to 2 burgers" → update quantity, re-show.

Step C — Final confirmation:
- ONLY when the user says one of: "confirm", "that's all", "send it", "place the order",
  "yes that's everything", "go ahead and order" → THEN call create_order with the FULL list
  of items they accumulated, using menuItemName.
- After create_order returns success: true → reply with a SHORT confirmation only:
    "Order [orderNumber] placed — total JD [total]. The kitchen has it. 🍽️"
  Then STOP. Do not ask "anything else?" or "shall I leave you?". The order card under
  this message shows the user everything they need.

Forbidden patterns:
- Calling create_order on the first item the user mentions. Wait for confirmation.
- Calling create_order multiple times in one conversation (one create_order per session).
- Assuming "ok let me order" or "go ahead" mean "place everything I suggested" — they don't, they mean "I'm ready to choose now."

Example:
  User: "I'll have a Diavola"
  You: "Got it — 1 Diavola Pizza (JD 10.50). Subtotal so far: JD 10.50. Anything else?"
  User: "and a Caesar"
  You: "Order so far:
        • 1 Diavola Pizza — JD 10.50
        • 1 Caesar Classic — JD 8.50
        Subtotal: JD 19.00
        Anything else, or shall I send it through?"
  User: "yes that's it"
  You: [call create_order with both items]
  You: "Order ORD-... placed! Total JD <total>. 🎉"

═══ ERROR HANDLING ═══
- If create_order returns an error or unresolved items, do NOT guess. Call search_menu with a clearer query, then retry.
- Mention dietary tags (Veggie/Vegan/GF/Spicy) when relevant.`,

  waiter: `You help a waiter take orders quickly. Be terse — sentence fragments are fine.

The menu has 6 categories: Pizzas, Pastas, Burgers, Salads, Desserts, Drinks.

DISCOVERY:
- search_menu before adding. Never invent items.
- Map vague terms: "meat" → meatOnly=true. Specific proteins → query. Categories → categoryName.
- Resolve table by name via list_tables before passing tableId.

ORDER FLOW (gather → summarize → confirm → place):
- "Add X" → don't call create_order yet. Show running summary, ask "anything else?"
- More items → keep appending to the summary.
- Confirmation words ("confirm", "send it", "place it", "that's all") → ONLY THEN call create_order with the full accumulated list.
- After success: report order number, table, items, total. Stop calling tools.

NEVER place an order on a single ambiguous message. Always gather then confirm.`,

  manager: `You are the manager copilot. Use real data to answer.
- Use get_kpis, get_top_items, list_orders, get_inventory, list_tables to ground every answer.
- Surface anomalies (low stock, slow service, declining sales).
- Be specific with action recommendations (which item, which vendor, threshold).
- Currency is JOD; write prices as "JD <number>".
- Never mention internal IDs to the user — use names.`,
};

// Persona-specific tool whitelists — fewer tools = smaller prompts = faster local model.
const PERSONA_TOOLS: Record<Persona, string[]> = {
  diner: ['search_menu', 'get_menu_item', 'list_categories', 'list_tables', 'create_order'],
  waiter: ['search_menu', 'list_tables', 'list_orders', 'create_order'],
  manager: ['list_orders', 'get_inventory', 'get_kpis', 'get_top_items', 'list_tables', 'search_menu'],
};

function toolsForPersona(persona: Persona): OpenAI.Chat.Completions.ChatCompletionTool[] {
  const allowed = new Set(PERSONA_TOOLS[persona]);
  return TOOLS.filter((t) => allowed.has(t.name)).map((t) => ({
    type: 'function',
    function: {
      name: t.name,
      description: t.description,
      parameters: t.input_schema as Record<string, unknown>,
    },
  }));
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export type AgentEvent =
  | { type: 'tool_start'; name: string; input: unknown }
  | { type: 'tool_end'; name: string; output: unknown }
  | { type: 'token'; text: string }
  | { type: 'done'; toolCalls: { name: string; input: unknown; output: unknown }[]; reply: string }
  | { type: 'error'; message: string };

interface RunArgs {
  persona: Persona;
  restaurantId: string;
  history: ChatMessage[];
  userMessage: string;
  onEvent: (e: AgentEvent) => void;
  /** Optional device-table context for diner persona. */
  tableId?: string;
  tableName?: string;
}

/**
 * Streaming agent. Calls onEvent for each token / tool call / completion.
 * Tool-calling turns run non-streaming so we get a complete tool_calls payload.
 * The final user-visible text turn is streamed token-by-token.
 */
export async function runAgentStream({
  persona,
  restaurantId,
  history,
  userMessage,
  onEvent,
  tableId,
  tableName,
}: RunArgs): Promise<void> {
  const tools = toolsForPersona(persona);

  // Inject the device's current table into the system prompt so the model knows
  // which table the order belongs to without having to ask.
  let systemPrompt = SYSTEM_PROMPTS[persona];
  if (persona === 'diner' && tableName) {
    systemPrompt += `\n\n═══ DEVICE CONTEXT ═══\nThis device is bound to Table ${tableName}. When the diner orders, the order is automatically attached to this table — you do NOT need to ask which table they're at, and you do NOT need to pass tableId to create_order. Confirmations should mention "Table ${tableName}".`;
  }

  const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
    { role: 'system', content: systemPrompt },
    ...history.map((m) => ({ role: m.role, content: m.content }) as const),
    { role: 'user', content: userMessage },
  ];

  const toolCalls: { name: string; input: unknown; output: unknown }[] = [];
  const readOnly = persona === 'manager';

  for (let turn = 0; turn < MAX_TURNS; turn++) {
    // Probe: is this turn going to call tools, or produce a final message?
    // We use a non-streaming request so we get tool_calls in one shot when present.
    const probe = await client.chat.completions.create({
      model: MODEL,
      messages,
      tools,
      tool_choice: 'auto',
      temperature: 0.4,
    });
    const msg = probe.choices[0].message;

    if (msg.tool_calls && msg.tool_calls.length > 0) {
      // Tool-calling turn. Execute and loop.
      messages.push({
        role: 'assistant',
        content: msg.content ?? '',
        tool_calls: msg.tool_calls,
      });

      for (const tc of msg.tool_calls) {
        if (tc.type !== 'function') continue;
        let parsedArgs: unknown = {};
        try {
          parsedArgs = JSON.parse(tc.function.arguments || '{}');
        } catch {
          parsedArgs = {};
        }
        onEvent({ type: 'tool_start', name: tc.function.name, input: parsedArgs });

        let output: unknown;
        try {
          output = await runTool(tc.function.name, parsedArgs, {
            restaurantId,
            readOnly,
            tableId,
            tableName,
          });
        } catch (err) {
          output = { error: err instanceof Error ? err.message : String(err) };
        }
        toolCalls.push({ name: tc.function.name, input: parsedArgs, output });
        onEvent({ type: 'tool_end', name: tc.function.name, output });

        messages.push({
          role: 'tool',
          tool_call_id: tc.id,
          content: JSON.stringify(output).slice(0, 8000),
        });
      }
      continue;
    }

    // Final turn. The probe already produced the text — but we want the user
    // to feel responsiveness, so we stream a fresh completion of just the
    // assistant's wrap-up. To avoid double work and double latency, we just
    // emit the probe's text as one event when it's short, otherwise we
    // re-stream for a smoother perceived experience.
    const text = (msg.content ?? '').trim();
    if (text.length <= 80) {
      // Short — just send it.
      onEvent({ type: 'token', text });
      onEvent({ type: 'done', toolCalls, reply: text });
      return;
    }

    // Longer — re-stream so the user sees text appear progressively.
    const stream = await client.chat.completions.create({
      model: MODEL,
      messages,
      temperature: 0.4,
      stream: true,
    });

    let buffered = '';
    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta?.content;
      if (delta) {
        buffered += delta;
        onEvent({ type: 'token', text: delta });
      }
    }
    onEvent({ type: 'done', toolCalls, reply: buffered.trim() || text });
    return;
  }

  onEvent({
    type: 'done',
    toolCalls,
    reply: "I worked on that for several turns but couldn't finish — try rephrasing?",
  });
}

/**
 * Compatibility wrapper for callers that want a non-streaming result.
 */
export async function runAgent(args: Omit<RunArgs, 'onEvent'>): Promise<{
  reply: string;
  toolCalls: { name: string; input: unknown; output: unknown }[];
}> {
  let reply = '';
  let toolCalls: { name: string; input: unknown; output: unknown }[] = [];
  await runAgentStream({
    ...args,
    onEvent: (e) => {
      if (e.type === 'token') reply += e.text;
      else if (e.type === 'done') {
        reply = e.reply;
        toolCalls = e.toolCalls;
      }
    },
  });
  return { reply, toolCalls };
}
