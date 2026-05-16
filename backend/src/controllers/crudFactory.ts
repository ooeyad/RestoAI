import { Request, Response, Router } from 'express';
import { ZodSchema } from 'zod';
import { prisma } from '../config/prisma';
import { asyncHandler } from '../middleware/asyncHandler';
import { validate } from '../middleware/validate';

type PrismaModelDelegate = {
  findMany: (args?: unknown) => Promise<unknown[]>;
  findUnique: (args: unknown) => Promise<unknown>;
  count: (args?: unknown) => Promise<number>;
  create: (args: unknown) => Promise<unknown>;
  update: (args: unknown) => Promise<unknown>;
  delete: (args: unknown) => Promise<unknown>;
};

export interface CrudOptions {
  modelName: keyof typeof prisma;
  createSchema: ZodSchema;
  updateSchema: ZodSchema;
  /** Default include relations on findMany/findUnique */
  include?: Record<string, unknown>;
  /** Searchable text fields for ?q= */
  searchFields?: string[];
  /** Filterable fields via query string e.g. ['restaurantId', 'status'] */
  filterableFields?: string[];
  /** Default order by */
  orderBy?: Record<string, 'asc' | 'desc'>;
}

/**
 * Build a fully-formed Express router that exposes:
 *   GET    /        list with pagination + search + filters
 *   GET    /:id     get one
 *   POST   /        create
 *   PATCH  /:id     update
 *   DELETE /:id     delete
 */
export function buildCrudRouter(opts: CrudOptions): Router {
  const router = Router();
  const model = (prisma as unknown as Record<string, PrismaModelDelegate>)[opts.modelName as string];

  // LIST
  router.get(
    '/',
    asyncHandler(async (req: Request, res: Response) => {
      const page = Math.max(1, Number(req.query.page ?? 1));
      const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize ?? 20)));
      const skip = (page - 1) * pageSize;

      const where: Record<string, unknown> = {};

      // search
      const q = (req.query.q as string | undefined)?.trim();
      if (q && opts.searchFields?.length) {
        where.OR = opts.searchFields.map((f) => ({ [f]: { contains: q, mode: 'insensitive' } }));
      }

      // simple equality filters (e.g. ?restaurantId=...&status=PLACED)
      // Coerce common string forms to native types so Prisma matches correctly.
      for (const field of opts.filterableFields ?? []) {
        const v = req.query[field];
        if (v === undefined) continue;
        if (v === 'true') where[field] = true;
        else if (v === 'false') where[field] = false;
        else where[field] = v;
      }

      const [items, total] = await Promise.all([
        model.findMany({
          where,
          skip,
          take: pageSize,
          include: opts.include,
          orderBy: opts.orderBy ?? { createdAt: 'desc' },
        }),
        model.count({ where }),
      ]);

      res.json({
        data: items,
        pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
      });
    }),
  );

  // GET ONE
  router.get(
    '/:id',
    asyncHandler(async (req: Request, res: Response) => {
      const item = await model.findUnique({ where: { id: req.params.id }, include: opts.include });
      if (!item) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Resource not found' } });
        return;
      }
      res.json({ data: item });
    }),
  );

  // CREATE
  router.post(
    '/',
    validate(opts.createSchema, 'body'),
    asyncHandler(async (req: Request, res: Response) => {
      const created = await model.create({ data: req.body, include: opts.include });
      res.status(201).json({ data: created });
    }),
  );

  // UPDATE
  router.patch(
    '/:id',
    validate(opts.updateSchema, 'body'),
    asyncHandler(async (req: Request, res: Response) => {
      const updated = await model.update({
        where: { id: req.params.id },
        data: req.body,
        include: opts.include,
      });
      res.json({ data: updated });
    }),
  );

  // DELETE
  router.delete(
    '/:id',
    asyncHandler(async (req: Request, res: Response) => {
      await model.delete({ where: { id: req.params.id } });
      res.status(204).send();
    }),
  );

  return router;
}
