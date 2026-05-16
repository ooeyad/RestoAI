import { z } from 'zod';

// Re-usable primitives
const id = z.string().uuid();
const decimalLike = z.union([z.number(), z.string()]).transform((v) => Number(v));
const optionalString = z.string().optional().nullable();

// ─────────────────────────────────────────────────────────────────
//  ENUM literals (mirror Prisma enums)
// ─────────────────────────────────────────────────────────────────
export const UserRoleEnum = z.enum(['OWNER', 'MANAGER', 'CHEF', 'WAITER', 'CASHIER', 'CUSTOMER']);
export const TableStatusEnum = z.enum(['AVAILABLE', 'OCCUPIED', 'RESERVED', 'CLEANING', 'OUT_OF_SERVICE']);
export const OrderStatusEnum = z.enum(['DRAFT', 'PLACED', 'PREPARING', 'READY', 'SERVED', 'COMPLETED', 'CANCELLED']);
export const OrderTypeEnum = z.enum(['DINE_IN', 'TAKEAWAY', 'DELIVERY']);
export const OrderItemStatusEnum = z.enum(['PENDING', 'IN_PROGRESS', 'READY', 'SERVED', 'CANCELLED']);
export const BillStatusEnum = z.enum(['OPEN', 'PARTIALLY_PAID', 'PAID', 'REFUNDED', 'VOID']);
export const PaymentMethodEnum = z.enum(['CASH', 'CARD', 'WALLET', 'ONLINE', 'BANK_TRANSFER']);
export const PaymentStatusEnum = z.enum(['PENDING', 'SUCCESS', 'FAILED', 'REFUNDED']);
export const StockMovementTypeEnum = z.enum(['PURCHASE', 'USAGE', 'ADJUSTMENT', 'WASTE', 'RETURN']);
export const UnitTypeEnum = z.enum(['GRAM', 'KILOGRAM', 'MILLILITER', 'LITER', 'PIECE', 'PACK', 'BOTTLE', 'BOX', 'DOZEN']);

// ─────────────────────────────────────────────────────────────────
//  Restaurant
// ─────────────────────────────────────────────────────────────────
export const restaurantCreateSchema = z.object({
  name: z.string().min(1),
  slug: z.string().min(1).regex(/^[a-z0-9-]+$/, 'lowercase letters, numbers, and dashes only'),
  description: optionalString,
  logoUrl: optionalString,
  coverUrl: optionalString,
  email: z.string().email().optional(),
  phone: optionalString,
  address: optionalString,
  city: optionalString,
  country: optionalString,
  currency: z.string().length(3).default('USD'),
  timezone: z.string().default('UTC'),
  taxRate: decimalLike.optional(),
  serviceFee: decimalLike.optional(),
  isActive: z.boolean().optional(),
});
export const restaurantUpdateSchema = restaurantCreateSchema.partial();

// ─────────────────────────────────────────────────────────────────
//  User
// ─────────────────────────────────────────────────────────────────
export const userCreateSchema = z.object({
  restaurantId: id.optional(),
  name: z.string().min(1),
  email: z.string().email(),
  phone: optionalString,
  passwordHash: z.string().min(6),
  role: UserRoleEnum.default('WAITER'),
  avatarUrl: optionalString,
  isActive: z.boolean().optional(),
});
export const userUpdateSchema = userCreateSchema.partial();

// ─────────────────────────────────────────────────────────────────
//  Customer
// ─────────────────────────────────────────────────────────────────
export const customerCreateSchema = z.object({
  restaurantId: id,
  name: z.string().min(1),
  email: z.string().email().optional(),
  phone: optionalString,
  loyaltyPoints: z.number().int().nonnegative().optional(),
  birthday: z.coerce.date().optional(),
  notes: optionalString,
});
export const customerUpdateSchema = customerCreateSchema.partial();

// ─────────────────────────────────────────────────────────────────
//  Table
// ─────────────────────────────────────────────────────────────────
export const tableCreateSchema = z.object({
  restaurantId: id,
  name: z.string().min(1),
  capacity: z.number().int().positive().default(4),
  location: optionalString,
  status: TableStatusEnum.default('AVAILABLE'),
  qrCode: optionalString,
  isActive: z.boolean().optional(),
});
export const tableUpdateSchema = tableCreateSchema.partial();

// ─────────────────────────────────────────────────────────────────
//  Vendor
// ─────────────────────────────────────────────────────────────────
export const vendorCreateSchema = z.object({
  restaurantId: id,
  name: z.string().min(1),
  contactPerson: optionalString,
  email: z.string().email().optional(),
  phone: optionalString,
  address: optionalString,
  taxId: optionalString,
  rating: decimalLike.optional(),
  notes: optionalString,
  isActive: z.boolean().optional(),
});
export const vendorUpdateSchema = vendorCreateSchema.partial();

// ─────────────────────────────────────────────────────────────────
//  Ingredient
// ─────────────────────────────────────────────────────────────────
export const ingredientCreateSchema = z.object({
  restaurantId: id,
  name: z.string().min(1),
  sku: optionalString,
  unit: UnitTypeEnum.default('GRAM'),
  costPerUnit: decimalLike.optional(),
  stockQuantity: decimalLike.optional(),
  reorderLevel: decimalLike.optional(),
  vendorId: id.optional().nullable(),
  notes: optionalString,
  isActive: z.boolean().optional(),
});
export const ingredientUpdateSchema = ingredientCreateSchema.partial();

// ─────────────────────────────────────────────────────────────────
//  StockMovement
// ─────────────────────────────────────────────────────────────────
export const stockMovementCreateSchema = z.object({
  restaurantId: id,
  ingredientId: id,
  vendorId: id.optional().nullable(),
  type: StockMovementTypeEnum,
  quantity: decimalLike,
  unitCost: decimalLike.optional(),
  totalCost: decimalLike.optional(),
  reference: optionalString,
  notes: optionalString,
  occurredAt: z.coerce.date().optional(),
});
export const stockMovementUpdateSchema = stockMovementCreateSchema.partial();

// ─────────────────────────────────────────────────────────────────
//  Recipe + RecipeIngredient
// ─────────────────────────────────────────────────────────────────
export const recipeIngredientInput = z.object({
  ingredientId: id,
  quantity: decimalLike,
  unit: UnitTypeEnum,
  notes: optionalString,
});

export const recipeCreateSchema = z.object({
  restaurantId: id,
  name: z.string().min(1),
  description: optionalString,
  instructions: optionalString,
  prepTimeMin: z.number().int().nonnegative().optional(),
  cookTimeMin: z.number().int().nonnegative().optional(),
  yield: z.number().int().positive().optional(),
  imageUrl: optionalString,
  isActive: z.boolean().optional(),
  ingredients: z
    .array(recipeIngredientInput)
    .optional()
    .transform((arr) => (arr ? { create: arr } : undefined)),
});
export const recipeUpdateSchema = recipeCreateSchema.partial();

// ─────────────────────────────────────────────────────────────────
//  MenuCategory
// ─────────────────────────────────────────────────────────────────
export const menuCategoryCreateSchema = z.object({
  restaurantId: id,
  name: z.string().min(1),
  description: optionalString,
  imageUrl: optionalString,
  sortOrder: z.number().int().optional(),
  isActive: z.boolean().optional(),
});
export const menuCategoryUpdateSchema = menuCategoryCreateSchema.partial();

// ─────────────────────────────────────────────────────────────────
//  MenuItem + Modifier
// ─────────────────────────────────────────────────────────────────
export const menuItemModifierInput = z.object({
  name: z.string().min(1),
  priceDelta: decimalLike.optional(),
  isDefault: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
});

export const menuItemCreateSchema = z.object({
  restaurantId: id,
  categoryId: id,
  recipeId: id.optional().nullable(),
  name: z.string().min(1),
  description: optionalString,
  price: decimalLike,
  cost: decimalLike.optional(),
  imageUrl: optionalString,
  preparationTimeMin: z.number().int().nonnegative().optional(),
  calories: z.number().int().nonnegative().optional(),
  isVegetarian: z.boolean().optional(),
  isVegan: z.boolean().optional(),
  isGlutenFree: z.boolean().optional(),
  isSpicy: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  isAvailable: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
  modifiers: z
    .array(menuItemModifierInput)
    .optional()
    .transform((arr) => (arr ? { create: arr } : undefined)),
});
export const menuItemUpdateSchema = menuItemCreateSchema.partial().extend({ modifiers: z.any().optional() });

// ─────────────────────────────────────────────────────────────────
//  Order + OrderItem
// ─────────────────────────────────────────────────────────────────
export const orderItemInput = z.object({
  menuItemId: id,
  quantity: z.number().int().positive().default(1),
  unitPrice: decimalLike.optional(), // server will fill from menu if absent
  modifiers: z.any().optional(),
  notes: optionalString,
  status: OrderItemStatusEnum.optional(),
});

export const orderCreateSchema = z.object({
  restaurantId: id,
  type: OrderTypeEnum.default('DINE_IN'),
  status: OrderStatusEnum.optional(),
  tableId: id.optional().nullable(),
  customerId: id.optional().nullable(),
  waiterId: id.optional().nullable(),
  guestsCount: z.number().int().positive().optional(),
  notes: optionalString,
  items: z.array(orderItemInput).min(1),
  discount: decimalLike.optional(),
});

export const orderUpdateSchema = z.object({
  status: OrderStatusEnum.optional(),
  tableId: id.optional().nullable(),
  customerId: id.optional().nullable(),
  waiterId: id.optional().nullable(),
  guestsCount: z.number().int().positive().optional(),
  notes: optionalString,
  discount: decimalLike.optional(),
});

// ─────────────────────────────────────────────────────────────────
//  Bill + Payment
// ─────────────────────────────────────────────────────────────────
export const billCreateSchema = z.object({
  orderId: id,
  cashierId: id.optional().nullable(),
  tip: decimalLike.optional(),
  discount: decimalLike.optional(),
});

export const billUpdateSchema = z.object({
  status: BillStatusEnum.optional(),
  tip: decimalLike.optional(),
  discount: decimalLike.optional(),
  cashierId: id.optional().nullable(),
});

export const paymentCreateSchema = z.object({
  billId: id,
  amount: decimalLike,
  method: PaymentMethodEnum,
  status: PaymentStatusEnum.optional(),
  reference: optionalString,
  paidAt: z.coerce.date().optional(),
});
export const paymentUpdateSchema = paymentCreateSchema.partial();
