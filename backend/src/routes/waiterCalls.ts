import { Router } from 'express';
import { z } from 'zod';
import { randomUUID } from 'crypto';
import { asyncHandler } from '../middleware/asyncHandler';
import { validate } from '../middleware/validate';
import { prisma } from '../config/prisma';
import { HttpError } from '../middleware/errorHandler';

/**
 * Lightweight in-memory waiter-call queue.
 * For a demo this is fine; promote to a Prisma model when you need durability or analytics.
 */

export type WaiterCallStatus = 'PENDING' | 'ACKNOWLEDGED' | 'RESOLVED' | 'CANCELLED';

export interface WaiterCall {
  id: string;
  restaurantId: string;
  tableId: string;
  tableName: string;
  reason?: string | null;
  status: WaiterCallStatus;
  createdAt: string;
  acknowledgedAt?: string | null;
  resolvedAt?: string | null;
  acknowledgedBy?: string | null;
}

const calls: WaiterCall[] = [];

const createSchema = z.object({
  restaurantId: z.string().uuid(),
  tableId: z.string().uuid(),
  reason: z.string().max(200).optional().nullable(),
});

const updateSchema = z.object({
  status: z.enum(['ACKNOWLEDGED', 'RESOLVED', 'CANCELLED']),
  acknowledgedBy: z.string().uuid().optional(),
});

export const waiterCallRouter: Router = Router();

// Create a new call
waiterCallRouter.post(
  '/',
  validate(createSchema, 'body'),
  asyncHandler(async (req, res) => {
    const { restaurantId, tableId, reason } = req.body as {
      restaurantId: string;
      tableId: string;
      reason?: string | null;
    };

    // Look up the table name so the waiter UI doesn't need to refetch.
    const table = await prisma.table.findFirst({ where: { id: tableId, restaurantId } });
    if (!table) throw new HttpError(404, 'Table not found');

    // De-dupe: if there's already a PENDING call for this table, return it instead of creating another.
    const existing = calls.find(
      (c) => c.tableId === tableId && c.status === 'PENDING' && c.restaurantId === restaurantId,
    );
    if (existing) {
      res.status(200).json({ data: existing });
      return;
    }

    const call: WaiterCall = {
      id: randomUUID(),
      restaurantId,
      tableId,
      tableName: table.name,
      reason: reason ?? null,
      status: 'PENDING',
      createdAt: new Date().toISOString(),
    };
    calls.push(call);
    res.status(201).json({ data: call });
  }),
);

// Auto-expire ACKNOWLEDGED calls after this many seconds — assumes the waiter
// has reached the table by then. Prevents the diner UI from sitting on
// "A waiter is on the way" forever if nobody manually resolves.
const AUTO_RESOLVE_AFTER_MS = 90_000;

function autoExpireAcknowledged(): void {
  const now = Date.now();
  for (const c of calls) {
    if (c.status === 'ACKNOWLEDGED' && c.acknowledgedAt) {
      const ackTime = new Date(c.acknowledgedAt).getTime();
      if (now - ackTime > AUTO_RESOLVE_AFTER_MS) {
        c.status = 'RESOLVED';
        c.resolvedAt = new Date().toISOString();
      }
    }
  }
}

// List calls — defaults to active (PENDING + ACKNOWLEDGED) and FIFO.
waiterCallRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    autoExpireAcknowledged();

    const restaurantId = String(req.query.restaurantId ?? '');
    const status = req.query.status as WaiterCallStatus | 'ACTIVE' | undefined;
    const tableId = req.query.tableId as string | undefined;

    let result = calls.filter((c) => !restaurantId || c.restaurantId === restaurantId);
    if (tableId) result = result.filter((c) => c.tableId === tableId);
    if (status === 'ACTIVE' || status === undefined) {
      result = result.filter((c) => c.status === 'PENDING' || c.status === 'ACKNOWLEDGED');
    } else {
      result = result.filter((c) => c.status === status);
    }
    // FIFO: oldest first
    result = [...result].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    res.json({ data: result });
  }),
);

// Update a call (acknowledge, resolve, cancel)
waiterCallRouter.patch(
  '/:id',
  validate(updateSchema, 'body'),
  asyncHandler(async (req, res) => {
    const { status, acknowledgedBy } = req.body as {
      status: 'ACKNOWLEDGED' | 'RESOLVED' | 'CANCELLED';
      acknowledgedBy?: string;
    };
    const call = calls.find((c) => c.id === req.params.id);
    if (!call) throw new HttpError(404, 'Call not found');

    call.status = status;
    if (status === 'ACKNOWLEDGED') {
      call.acknowledgedAt = new Date().toISOString();
      call.acknowledgedBy = acknowledgedBy ?? null;
    }
    if (status === 'RESOLVED' || status === 'CANCELLED') {
      call.resolvedAt = new Date().toISOString();
    }
    res.json({ data: call });
  }),
);
