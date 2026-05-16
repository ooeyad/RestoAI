import { Request, Response, Router } from 'express';
import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { asyncHandler } from '../middleware/asyncHandler';
import { validate } from '../middleware/validate';
import { billCreateSchema, billUpdateSchema, paymentCreateSchema } from '../validators/schemas';
import { HttpError } from '../middleware/errorHandler';

const includeFull = {
  order: { include: { items: true } },
  customer: true,
  cashier: true,
  payments: true,
} satisfies Prisma.BillInclude;

function generateBillNumber(): string {
  const d = new Date();
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const rand = Math.floor(Math.random() * 9000 + 1000);
  return `BILL-${stamp}-${rand}`;
}

export const billRouter: Router = Router();

// LIST
billRouter.get(
  '/',
  asyncHandler(async (req: Request, res: Response) => {
    const page = Math.max(1, Number(req.query.page ?? 1));
    const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize ?? 20)));
    const where: Prisma.BillWhereInput = {};
    if (req.query.restaurantId) where.restaurantId = String(req.query.restaurantId);
    if (req.query.status) where.status = req.query.status as Prisma.BillWhereInput['status'];

    const [data, total] = await Promise.all([
      prisma.bill.findMany({
        where,
        include: includeFull,
        orderBy: { issuedAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.bill.count({ where }),
    ]);
    res.json({ data, pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) } });
  }),
);

// GET ONE
billRouter.get(
  '/:id',
  asyncHandler(async (req: Request, res: Response) => {
    const bill = await prisma.bill.findUnique({ where: { id: req.params.id }, include: includeFull });
    if (!bill) throw new HttpError(404, 'Bill not found');
    res.json({ data: bill });
  }),
);

// CREATE bill from an existing order
billRouter.post(
  '/',
  validate(billCreateSchema, 'body'),
  asyncHandler(async (req: Request, res: Response) => {
    const { orderId, cashierId, tip = 0, discount } = req.body as {
      orderId: string;
      cashierId?: string | null;
      tip?: number;
      discount?: number;
    };

    const order = await prisma.order.findUnique({ where: { id: orderId }, include: { bill: true } });
    if (!order) throw new HttpError(404, 'Order not found');
    if (order.bill) throw new HttpError(409, 'Order already has a bill');

    const finalDiscount = discount ?? Number(order.discount);
    const subtotal = Number(order.subtotal);
    const taxAmount = Number(order.taxAmount);
    const serviceFee = Number(order.serviceFee);
    const total = Number((subtotal + taxAmount + serviceFee + Number(tip) - finalDiscount).toFixed(2));

    const bill = await prisma.bill.create({
      data: {
        restaurantId: order.restaurantId,
        orderId: order.id,
        customerId: order.customerId,
        cashierId: cashierId ?? null,
        billNumber: generateBillNumber(),
        subtotal,
        taxAmount,
        serviceFee,
        discount: finalDiscount,
        tip,
        total,
        amountPaid: 0,
        balanceDue: total,
        status: 'OPEN',
      },
      include: includeFull,
    });

    res.status(201).json({ data: bill });
  }),
);

// UPDATE bill (tip, status, discount)
billRouter.patch(
  '/:id',
  validate(billUpdateSchema, 'body'),
  asyncHandler(async (req: Request, res: Response) => {
    const bill = await prisma.bill.update({
      where: { id: req.params.id },
      data: req.body,
      include: includeFull,
    });
    res.json({ data: bill });
  }),
);

// DELETE bill
billRouter.delete(
  '/:id',
  asyncHandler(async (req: Request, res: Response) => {
    await prisma.bill.delete({ where: { id: req.params.id } });
    res.status(204).send();
  }),
);

// ─── Payments (nested under /bills/:id/payments) ───
billRouter.post(
  '/:id/payments',
  validate(paymentCreateSchema.omit({ billId: true }), 'body'),
  asyncHandler(async (req: Request, res: Response) => {
    const billId = req.params.id;
    const { amount, method, status = 'SUCCESS', reference, paidAt } = req.body as {
      amount: number;
      method: 'CASH' | 'CARD' | 'WALLET' | 'ONLINE' | 'BANK_TRANSFER';
      status?: 'PENDING' | 'SUCCESS' | 'FAILED' | 'REFUNDED';
      reference?: string | null;
      paidAt?: Date;
    };

    const result = await prisma.$transaction(async (tx) => {
      const bill = await tx.bill.findUnique({ where: { id: billId } });
      if (!bill) throw new HttpError(404, 'Bill not found');

      const payment = await tx.payment.create({
        data: { billId, amount, method, status, reference: reference ?? null, paidAt: paidAt ?? new Date() },
      });

      if (status === 'SUCCESS') {
        const newPaid = Number(bill.amountPaid) + Number(amount);
        const newBalance = Number(bill.total) - newPaid;
        const newStatus = newBalance <= 0 ? 'PAID' : 'PARTIALLY_PAID';
        await tx.bill.update({
          where: { id: billId },
          data: {
            amountPaid: newPaid,
            balanceDue: Math.max(0, newBalance),
            status: newStatus,
            paidAt: newStatus === 'PAID' ? new Date() : null,
          },
        });
      }

      return payment;
    });

    res.status(201).json({ data: result });
  }),
);

billRouter.get(
  '/:id/payments',
  asyncHandler(async (req: Request, res: Response) => {
    const payments = await prisma.payment.findMany({
      where: { billId: req.params.id },
      orderBy: { paidAt: 'desc' },
    });
    res.json({ data: payments });
  }),
);
