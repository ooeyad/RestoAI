import { Request, Response, Router } from 'express';
import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { asyncHandler } from '../middleware/asyncHandler';
import { validate } from '../middleware/validate';
import { orderCreateSchema, orderUpdateSchema } from '../validators/schemas';
import { HttpError } from '../middleware/errorHandler';

const includeFull = {
  table: true,
  customer: true,
  waiter: true,
  items: { include: { menuItem: true } },
  bill: true,
} satisfies Prisma.OrderInclude;

function generateOrderNumber(): string {
  const d = new Date();
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const rand = Math.floor(Math.random() * 9000 + 1000);
  return `ORD-${stamp}-${rand}`;
}

export const orderRouter: Router = Router();

// LIST
orderRouter.get(
  '/',
  asyncHandler(async (req: Request, res: Response) => {
    const page = Math.max(1, Number(req.query.page ?? 1));
    const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize ?? 20)));
    const where: Prisma.OrderWhereInput = {};
    if (req.query.restaurantId) where.restaurantId = String(req.query.restaurantId);
    if (req.query.status) where.status = req.query.status as Prisma.OrderWhereInput['status'];
    if (req.query.tableId) where.tableId = String(req.query.tableId);
    if (req.query.customerId) where.customerId = String(req.query.customerId);

    const [data, total] = await Promise.all([
      prisma.order.findMany({
        where,
        include: includeFull,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.order.count({ where }),
    ]);
    res.json({ data, pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) } });
  }),
);

// GET ONE
orderRouter.get(
  '/:id',
  asyncHandler(async (req: Request, res: Response) => {
    const order = await prisma.order.findUnique({ where: { id: req.params.id }, include: includeFull });
    if (!order) throw new HttpError(404, 'Order not found');
    res.json({ data: order });
  }),
);

// CREATE — atomically priced from menu, with totals
orderRouter.post(
  '/',
  validate(orderCreateSchema, 'body'),
  asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as {
      restaurantId: string;
      type: 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY';
      status?: 'DRAFT' | 'PLACED' | 'PREPARING' | 'READY' | 'SERVED' | 'COMPLETED' | 'CANCELLED';
      tableId?: string | null;
      customerId?: string | null;
      waiterId?: string | null;
      guestsCount?: number;
      notes?: string | null;
      discount?: number;
      items: Array<{
        menuItemId: string;
        quantity: number;
        unitPrice?: number;
        modifiers?: unknown;
        notes?: string | null;
      }>;
    };

    const restaurant = await prisma.restaurant.findUnique({ where: { id: body.restaurantId } });
    if (!restaurant) throw new HttpError(404, 'Restaurant not found');

    // Pull menu item prices in one query
    const menuItems = await prisma.menuItem.findMany({
      where: { id: { in: body.items.map((i) => i.menuItemId) } },
    });
    const menuMap = new Map(menuItems.map((m) => [m.id, m]));

    const itemsCreate = body.items.map((it) => {
      const mi = menuMap.get(it.menuItemId);
      if (!mi) throw new HttpError(400, `Menu item ${it.menuItemId} not found`);
      const unitPrice = it.unitPrice ?? Number(mi.price);
      const lineTotal = unitPrice * it.quantity;
      return {
        menuItemId: it.menuItemId,
        quantity: it.quantity,
        unitPrice,
        modifiers: (it.modifiers as Prisma.InputJsonValue) ?? Prisma.JsonNull,
        notes: it.notes ?? null,
        lineTotal,
      };
    });

    const subtotal = itemsCreate.reduce((s, it) => s + it.lineTotal, 0);
    const discount = body.discount ?? 0;
    const taxableBase = Math.max(0, subtotal - discount);
    const taxAmount = Number((taxableBase * (Number(restaurant.taxRate) / 100)).toFixed(2));
    const serviceFee = Number((taxableBase * (Number(restaurant.serviceFee) / 100)).toFixed(2));
    const total = Number((taxableBase + taxAmount + serviceFee).toFixed(2));

    const created = await prisma.order.create({
      data: {
        restaurantId: body.restaurantId,
        orderNumber: generateOrderNumber(),
        type: body.type,
        status: body.status ?? 'PLACED',
        tableId: body.tableId ?? null,
        customerId: body.customerId ?? null,
        waiterId: body.waiterId ?? null,
        guestsCount: body.guestsCount ?? 1,
        notes: body.notes ?? null,
        subtotal,
        taxAmount,
        serviceFee,
        discount,
        total,
        placedAt: body.status === 'DRAFT' ? null : new Date(),
        items: { create: itemsCreate },
      },
      include: includeFull,
    });

    // If table provided, mark it occupied
    if (created.tableId) {
      await prisma.table.update({ where: { id: created.tableId }, data: { status: 'OCCUPIED' } });
    }

    res.status(201).json({ data: created });
  }),
);

// UPDATE (status, table, customer, etc.)
orderRouter.patch(
  '/:id',
  validate(orderUpdateSchema, 'body'),
  asyncHandler(async (req: Request, res: Response) => {
    const updated = await prisma.order.update({
      where: { id: req.params.id },
      data: {
        ...req.body,
        completedAt:
          req.body.status === 'COMPLETED' ? new Date() : req.body.status === 'CANCELLED' ? new Date() : undefined,
      },
      include: includeFull,
    });

    // Free the table if order is completed/cancelled
    if (updated.tableId && (updated.status === 'COMPLETED' || updated.status === 'CANCELLED')) {
      await prisma.table.update({ where: { id: updated.tableId }, data: { status: 'AVAILABLE' } });
    }

    res.json({ data: updated });
  }),
);

// DELETE
orderRouter.delete(
  '/:id',
  asyncHandler(async (req: Request, res: Response) => {
    await prisma.order.delete({ where: { id: req.params.id } });
    res.status(204).send();
  }),
);
