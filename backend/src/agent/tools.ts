import type Anthropic from '@anthropic-ai/sdk';
import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';

/**
 * Tool definitions exposed to Claude. Each tool wraps a focused, safe operation
 * on the restaurant data so the model has narrow, predictable surface area.
 */
export type Tool = Anthropic.Tool;

export const TOOLS: Tool[] = [
  {
    name: 'search_menu',
    description:
      'Search the menu. Combine filters as needed. Important: the database does NOT have a "meat" tag. For meat-based requests set meatOnly=true (returns non-vegetarian items). For specific proteins use the query field with the protein name (e.g. "beef", "chicken", "salmon").',
    input_schema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description:
            'Free-text search across name and description. Examples: "beef", "chicken", "spicy", "pesto". Avoid generic words like "meat" — use meatOnly=true instead.',
        },
        categoryName: {
          type: 'string',
          description: 'Filter to one category. Available categories: Pizzas, Pastas, Burgers, Salads, Desserts, Drinks.',
        },
        vegetarian: { type: 'boolean', description: 'Only vegetarian items' },
        vegan: { type: 'boolean', description: 'Only vegan items' },
        glutenFree: { type: 'boolean', description: 'Only gluten-free items' },
        spicy: { type: 'boolean', description: 'Only spicy items' },
        meatOnly: {
          type: 'boolean',
          description:
            'Only items that contain meat. Implemented as the inverse of isVegetarian. Use this for any meat-based request.',
        },
        maxPrice: { type: 'number', description: 'Maximum price in JOD' },
        featured: { type: 'boolean', description: 'Only featured items' },
        limit: { type: 'integer', default: 10 },
      },
    },
  },
  {
    name: 'get_menu_item',
    description: 'Fetch full detail for a single menu item by id, including modifiers.',
    input_schema: {
      type: 'object',
      required: ['id'],
      properties: { id: { type: 'string' } },
    },
  },
  {
    name: 'list_categories',
    description: 'List all menu categories for the restaurant.',
    input_schema: { type: 'object', properties: {} },
  },
  {
    name: 'list_tables',
    description: 'List tables with their current status. Useful for waiter/manager.',
    input_schema: {
      type: 'object',
      properties: {
        status: {
          type: 'string',
          enum: ['AVAILABLE', 'OCCUPIED', 'RESERVED', 'CLEANING', 'OUT_OF_SERVICE'],
        },
      },
    },
  },
  {
    name: 'list_orders',
    description: 'List recent orders, optionally filtered by status. Use for manager analytics or waiter status checks.',
    input_schema: {
      type: 'object',
      properties: {
        status: {
          type: 'string',
          enum: ['DRAFT', 'PLACED', 'PREPARING', 'READY', 'SERVED', 'COMPLETED', 'CANCELLED'],
        },
        limit: { type: 'integer', default: 10 },
        sinceHours: { type: 'integer', description: 'Only orders from the last N hours' },
      },
    },
  },
  {
    name: 'create_order',
    description:
      'Create a new order. Each item should reference EITHER a menuItemId from a recent search_menu call OR an exact menuItemName (preferred — much more reliable). Use search_menu first if unsure of the exact name. Never invent IDs. Returns the created order with order number and total.',
    input_schema: {
      type: 'object',
      required: ['items'],
      properties: {
        items: {
          type: 'array',
          items: {
            type: 'object',
            required: ['quantity'],
            properties: {
              menuItemId: {
                type: 'string',
                description: 'UUID returned from search_menu. Optional if menuItemName is provided.',
              },
              menuItemName: {
                type: 'string',
                description: 'Exact name from the menu (case-insensitive). Use this when you don\'t have a current id.',
              },
              quantity: { type: 'integer', minimum: 1 },
              notes: { type: 'string' },
            },
          },
        },
        tableId: { type: 'string' },
        type: { type: 'string', enum: ['DINE_IN', 'TAKEAWAY', 'DELIVERY'], default: 'DINE_IN' },
        guestsCount: { type: 'integer' },
        notes: { type: 'string' },
      },
    },
  },
  {
    name: 'get_inventory',
    description: 'List ingredients with stock levels. Set lowOnly=true to only see items at or below their reorder level.',
    input_schema: {
      type: 'object',
      properties: {
        lowOnly: { type: 'boolean', default: false },
      },
    },
  },
  {
    name: 'get_kpis',
    description: 'Today\'s key metrics: revenue, orders count, occupancy. Use for manager dashboards.',
    input_schema: { type: 'object', properties: {} },
  },
  {
    name: 'get_top_items',
    description: 'Top-selling menu items by quantity sold within a time window.',
    input_schema: {
      type: 'object',
      properties: {
        sinceHours: { type: 'integer', default: 168 },
        limit: { type: 'integer', default: 5 },
      },
    },
  },
];

interface ToolContext {
  restaurantId: string;
  /** If true, mutating tools (create_order) are not allowed. */
  readOnly?: boolean;
  /** The table the device is currently bound to. Used as the default for create_order. */
  tableId?: string;
  tableName?: string;
}

export async function runTool(
  name: string,
  rawInput: unknown,
  ctx: ToolContext,
): Promise<unknown> {
  const input = (rawInput ?? {}) as Record<string, any>;
  switch (name) {
    case 'search_menu':
      return await searchMenu(input, ctx);
    case 'get_menu_item':
      return await getMenuItem(input.id, ctx);
    case 'list_categories':
      return await listCategories(ctx);
    case 'list_tables':
      return await listTables(input, ctx);
    case 'list_orders':
      return await listOrders(input, ctx);
    case 'create_order':
      if (ctx.readOnly) return { error: 'Read-only context. Cannot create orders here.' };
      return await createOrder(input, ctx);
    case 'get_inventory':
      return await getInventory(input, ctx);
    case 'get_kpis':
      return await getKpis(ctx);
    case 'get_top_items':
      return await getTopItems(input, ctx);
    default:
      return { error: `Unknown tool: ${name}` };
  }
}

// ─────────────────────────────────────────────────────────────────
//  Implementations
// ─────────────────────────────────────────────────────────────────

async function searchMenu(input: Record<string, any>, { restaurantId }: ToolContext) {
  const where: Prisma.MenuItemWhereInput = {
    restaurantId,
    isAvailable: true,
  };
  if (input.query) {
    where.OR = [
      { name: { contains: input.query, mode: 'insensitive' } },
      { description: { contains: input.query, mode: 'insensitive' } },
    ];
  }
  if (input.categoryName) {
    where.category = { name: { equals: input.categoryName, mode: 'insensitive' } };
  }
  if (input.vegetarian) where.isVegetarian = true;
  if (input.vegan) where.isVegan = true;
  if (input.glutenFree) where.isGlutenFree = true;
  if (input.spicy) where.isSpicy = true;
  if (input.featured) where.isFeatured = true;
  if (input.meatOnly) where.isVegetarian = false;
  if (typeof input.maxPrice === 'number') where.price = { lte: input.maxPrice };

  const limit = Math.min(20, input.limit ?? 10);

  // Pull enough items to give a varied selection across categories,
  // then round-robin so we don't return 10 pizzas in a row when the
  // user asks for something open-ended like "meat" or "spicy".
  const pool = await prisma.menuItem.findMany({
    where,
    include: { category: true, modifiers: true },
    take: 100,
    orderBy: [{ isFeatured: 'desc' }, { sortOrder: 'asc' }],
  });

  // Group by category, then interleave (round-robin) to maximize variety.
  const buckets = new Map<string, typeof pool>();
  for (const item of pool) {
    const key = item.category?.name ?? 'other';
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key)!.push(item);
  }
  const order = [...buckets.keys()];
  const interleaved: typeof pool = [];
  while (interleaved.length < limit) {
    let progressed = false;
    for (const cat of order) {
      const next = buckets.get(cat)?.shift();
      if (next) {
        interleaved.push(next);
        progressed = true;
        if (interleaved.length >= limit) break;
      }
    }
    if (!progressed) break;
  }

  return interleaved.map((i) => ({
    id: i.id,
    name: i.name,
    description: i.description,
    price: Number(i.price),
    category: i.category?.name,
    imageUrl: i.imageUrl,
    isVegetarian: i.isVegetarian,
    isVegan: i.isVegan,
    isGlutenFree: i.isGlutenFree,
    isSpicy: i.isSpicy,
    preparationTimeMin: i.preparationTimeMin,
    calories: i.calories,
  }));
}

async function getMenuItem(id: string, { restaurantId }: ToolContext) {
  const item = await prisma.menuItem.findFirst({
    where: { id, restaurantId },
    include: { modifiers: true, category: true, recipe: true },
  });
  if (!item) return { error: 'Not found' };
  return {
    id: item.id,
    name: item.name,
    description: item.description,
    price: Number(item.price),
    category: item.category?.name,
    imageUrl: item.imageUrl,
    modifiers: item.modifiers.map((m) => ({ id: m.id, name: m.name, priceDelta: Number(m.priceDelta) })),
    isVegetarian: item.isVegetarian,
    isVegan: item.isVegan,
    isGlutenFree: item.isGlutenFree,
    isSpicy: item.isSpicy,
    preparationTimeMin: item.preparationTimeMin,
    calories: item.calories,
  };
}

async function listCategories({ restaurantId }: ToolContext) {
  const cats = await prisma.menuCategory.findMany({
    where: { restaurantId, isActive: true },
    orderBy: { sortOrder: 'asc' },
  });
  return cats.map((c) => ({ id: c.id, name: c.name, description: c.description }));
}

async function listTables(input: Record<string, any>, { restaurantId }: ToolContext) {
  const tables = await prisma.table.findMany({
    where: { restaurantId, status: input.status, isActive: true },
    orderBy: { name: 'asc' },
  });
  return tables.map((t) => ({
    id: t.id,
    name: t.name,
    capacity: t.capacity,
    location: t.location,
    status: t.status,
  }));
}

async function listOrders(input: Record<string, any>, { restaurantId }: ToolContext) {
  const where: Prisma.OrderWhereInput = { restaurantId };
  if (input.status) where.status = input.status;
  if (input.sinceHours) {
    where.createdAt = { gte: new Date(Date.now() - input.sinceHours * 3600 * 1000) };
  }
  const orders = await prisma.order.findMany({
    where,
    include: { items: { include: { menuItem: true } }, table: true },
    orderBy: { createdAt: 'desc' },
    take: Math.min(50, input.limit ?? 10),
  });
  return orders.map((o) => ({
    id: o.id,
    orderNumber: o.orderNumber,
    status: o.status,
    type: o.type,
    table: o.table?.name,
    total: Number(o.total),
    placedAt: o.placedAt,
    items: o.items.map((it) => ({
      name: it.menuItem.name,
      quantity: it.quantity,
      lineTotal: Number(it.lineTotal),
    })),
  }));
}

async function createOrder(input: Record<string, any>, ctx: ToolContext) {
  const { restaurantId } = ctx;
  const restaurant = await prisma.restaurant.findUnique({ where: { id: restaurantId } });
  if (!restaurant) return { error: 'Restaurant not found' };

  // Default to the device-bound table if the model didn't supply one.
  // This is the common case for the iPad-on-table scenario.
  const tableId = input.tableId ?? ctx.tableId ?? null;

  const requestedItems = (input.items ?? []) as Array<{
    menuItemId?: string;
    menuItemName?: string;
    quantity: number;
    notes?: string;
  }>;

  if (requestedItems.length === 0) {
    return { error: 'No items provided. Each item needs either menuItemId (from search_menu) or menuItemName (exact name).' };
  }

  // Resolve every requested item up-front — collect the misses so we can return
  // a clear, actionable error to the model rather than throwing on the first failure.
  const lines: Array<{ menuItemId: string; quantity: number; unitPrice: number; lineTotal: number; notes: string | null; resolvedName: string }> = [];
  const unresolved: Array<{ requested: string; reason: string }> = [];

  for (const it of requestedItems) {
    let mi: { id: string; name: string; price: any; isAvailable: boolean } | null = null;

    if (it.menuItemId) {
      mi = await prisma.menuItem.findFirst({
        where: { id: it.menuItemId, restaurantId },
        select: { id: true, name: true, price: true, isAvailable: true },
      });
      if (!mi) {
        unresolved.push({ requested: it.menuItemId, reason: 'menuItemId not found in this restaurant' });
        continue;
      }
    } else if (it.menuItemName) {
      // Try exact case-insensitive match first.
      mi = await prisma.menuItem.findFirst({
        where: {
          restaurantId,
          name: { equals: it.menuItemName, mode: 'insensitive' },
        },
        select: { id: true, name: true, price: true, isAvailable: true },
      });
      // Fall back to a contains match.
      if (!mi) {
        mi = await prisma.menuItem.findFirst({
          where: {
            restaurantId,
            name: { contains: it.menuItemName, mode: 'insensitive' },
          },
          select: { id: true, name: true, price: true, isAvailable: true },
        });
      }
      if (!mi) {
        unresolved.push({
          requested: it.menuItemName,
          reason: 'No menu item with that name. Call search_menu with a query to find the right name.',
        });
        continue;
      }
    } else {
      unresolved.push({ requested: '(missing)', reason: 'Item must have either menuItemId or menuItemName.' });
      continue;
    }

    if (!mi.isAvailable) {
      unresolved.push({ requested: mi.name, reason: 'Item is currently unavailable. Suggest something else from search_menu.' });
      continue;
    }

    const unitPrice = Number(mi.price);
    lines.push({
      menuItemId: mi.id,
      quantity: it.quantity,
      unitPrice,
      lineTotal: unitPrice * it.quantity,
      notes: it.notes ?? null,
      resolvedName: mi.name,
    });
  }

  if (unresolved.length > 0) {
    return {
      error: 'Could not resolve some items.',
      unresolved,
      hint: 'Call search_menu first to get exact names, then retry create_order with menuItemName.',
    };
  }

  const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0);
  const taxAmount = Number(((subtotal * Number(restaurant.taxRate)) / 100).toFixed(2));
  const serviceFee = Number(((subtotal * Number(restaurant.serviceFee)) / 100).toFixed(2));
  const total = Number((subtotal + taxAmount + serviceFee).toFixed(2));

  const orderNumber = `ORD-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(
    Math.random() * 9000 + 1000,
  )}`;

  const created = await prisma.order.create({
    data: {
      restaurantId,
      orderNumber,
      type: input.type ?? 'DINE_IN',
      status: 'PLACED',
      tableId,
      guestsCount: input.guestsCount ?? 1,
      notes: input.notes ?? null,
      subtotal,
      taxAmount,
      serviceFee,
      total,
      placedAt: new Date(),
      items: {
        create: lines.map(({ resolvedName, ...rest }) => rest),
      },
    },
  });
  if (created.tableId) {
    await prisma.table.update({ where: { id: created.tableId }, data: { status: 'OCCUPIED' } });
  }
  return {
    success: true,
    orderNumber: created.orderNumber,
    total: Number(created.total),
    status: created.status,
    items: lines.map((l) => ({ name: l.resolvedName, quantity: l.quantity, lineTotal: l.lineTotal })),
  };
}

async function getInventory(input: Record<string, any>, { restaurantId }: ToolContext) {
  const items = await prisma.ingredient.findMany({
    where: { restaurantId, isActive: true },
    include: { vendor: true },
    orderBy: { name: 'asc' },
  });
  const mapped = items.map((i) => ({
    id: i.id,
    name: i.name,
    unit: i.unit,
    stock: Number(i.stockQuantity),
    reorderLevel: Number(i.reorderLevel),
    costPerUnit: Number(i.costPerUnit),
    vendor: i.vendor?.name,
    isLow: Number(i.reorderLevel) > 0 && Number(i.stockQuantity) <= Number(i.reorderLevel),
  }));
  return input.lowOnly ? mapped.filter((i) => i.isLow) : mapped;
}

async function getKpis({ restaurantId }: ToolContext) {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const [orders, tables, activeOrders] = await Promise.all([
    prisma.order.findMany({
      where: { restaurantId, createdAt: { gte: startOfDay } },
    }),
    prisma.table.findMany({ where: { restaurantId, isActive: true } }),
    prisma.order.count({
      where: { restaurantId, status: { in: ['PLACED', 'PREPARING', 'READY', 'SERVED'] } },
    }),
  ]);

  const revenue = orders.reduce((s, o) => s + Number(o.total), 0);
  const occupied = tables.filter((t) => t.status === 'OCCUPIED').length;
  return {
    todayRevenue: Number(revenue.toFixed(2)),
    todayOrderCount: orders.length,
    activeOrderCount: activeOrders,
    tablesOccupied: occupied,
    tablesTotal: tables.length,
    occupancyPct: tables.length > 0 ? Math.round((occupied / tables.length) * 100) : 0,
  };
}

async function getTopItems(input: Record<string, any>, { restaurantId }: ToolContext) {
  const since = new Date(Date.now() - (input.sinceHours ?? 168) * 3600 * 1000);
  const grouped = await prisma.orderItem.groupBy({
    by: ['menuItemId'],
    where: {
      order: { restaurantId, createdAt: { gte: since }, status: { not: 'CANCELLED' } },
    },
    _sum: { quantity: true, lineTotal: true },
    orderBy: { _sum: { quantity: 'desc' } },
    take: Math.min(20, input.limit ?? 5),
  });
  const items = await prisma.menuItem.findMany({
    where: { id: { in: grouped.map((g) => g.menuItemId) } },
  });
  const itemMap = new Map(items.map((i) => [i.id, i]));
  return grouped.map((g) => ({
    name: itemMap.get(g.menuItemId)?.name ?? 'unknown',
    quantitySold: g._sum.quantity ?? 0,
    revenue: Number(g._sum.lineTotal ?? 0),
  }));
}
