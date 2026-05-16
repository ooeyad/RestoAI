import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../middleware/asyncHandler';
import { validate } from '../middleware/validate';
import { runAgent, runAgentStream, type Persona } from './agent';
import { TOOLS } from './tools';

const chatBodySchema = z.object({
  persona: z.enum(['diner', 'waiter', 'manager']),
  restaurantId: z.string().uuid(),
  message: z.string().min(1).max(2000),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string(),
      }),
    )
    .max(50)
    .optional(),
  /** Diner persona: the table this device is bound to. */
  tableId: z.string().uuid().optional(),
  tableName: z.string().optional(),
});

export const agentRouter: Router = Router();

// Non-streaming endpoint (kept for tools/scripts).
agentRouter.post(
  '/chat',
  validate(chatBodySchema, 'body'),
  asyncHandler(async (req, res) => {
    const { persona, restaurantId, message, history, tableId, tableName } = req.body as {
      persona: Persona;
      restaurantId: string;
      message: string;
      history?: { role: 'user' | 'assistant'; content: string }[];
      tableId?: string;
      tableName?: string;
    };
    try {
      const result = await runAgent({
        persona,
        restaurantId,
        history: history ?? [],
        userMessage: message,
        tableId,
        tableName,
      });
      res.json({ data: result });
    } catch (err) {
      const status = (err as { status?: number }).status ?? 500;
      const message = err instanceof Error ? err.message : 'Agent failure';
      // eslint-disable-next-line no-console
      console.error('[agent/chat]', status, message, err);
      res.status(status).json({ error: { code: 'AGENT_ERROR', message } });
    }
  }),
);

// Streaming endpoint via Server-Sent Events.
agentRouter.post(
  '/stream',
  validate(chatBodySchema, 'body'),
  asyncHandler(async (req, res) => {
    const { persona, restaurantId, message, history, tableId, tableName } = req.body as {
      persona: Persona;
      restaurantId: string;
      message: string;
      history?: { role: 'user' | 'assistant'; content: string }[];
      tableId?: string;
      tableName?: string;
    };

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const send = (payload: unknown) => {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    try {
      await runAgentStream({
        persona,
        restaurantId,
        history: history ?? [],
        userMessage: message,
        onEvent: send,
        tableId,
        tableName,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Agent failure';
      // eslint-disable-next-line no-console
      console.error('[agent/stream]', message, err);
      send({ type: 'error', message });
    } finally {
      res.end();
    }
  }),
);

agentRouter.get('/tools', (_req, res) => {
  res.json({
    data: TOOLS.map((t) => ({ name: t.name, description: t.description })),
  });
});
