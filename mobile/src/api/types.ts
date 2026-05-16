// Mirror of backend Prisma types — kept loose to avoid coupling.

export interface Restaurant {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  logoUrl?: string | null;
  coverUrl?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  city?: string | null;
  country?: string | null;
  currency: string;
  timezone: string;
  taxRate: string | number;
  serviceFee: string | number;
  isActive: boolean;
}

export type TableStatus = 'AVAILABLE' | 'OCCUPIED' | 'RESERVED' | 'CLEANING' | 'OUT_OF_SERVICE';

export interface Table {
  id: string;
  restaurantId: string;
  name: string;
  capacity: number;
  location?: string | null;
  status: TableStatus;
  qrCode?: string | null;
  isActive: boolean;
}

export interface MenuCategory {
  id: string;
  restaurantId: string;
  name: string;
  description?: string | null;
  imageUrl?: string | null;
  sortOrder: number;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface MenuItemModifier {
  id: string;
  menuItemId: string;
  name: string;
  priceDelta: string | number;
  isDefault: boolean;
  sortOrder: number;
}

export interface MenuItem {
  id: string;
  restaurantId: string;
  categoryId: string;
  recipeId?: string | null;
  name: string;
  description?: string | null;
  price: string | number;
  cost: string | number;
  imageUrl?: string | null;
  preparationTimeMin: number;
  calories?: number | null;
  isVegetarian: boolean;
  isVegan: boolean;
  isGlutenFree: boolean;
  isSpicy: boolean;
  isFeatured: boolean;
  isAvailable: boolean;
  sortOrder: number;
  category?: MenuCategory;
  modifiers?: MenuItemModifier[];
}

export type OrderStatus =
  | 'DRAFT'
  | 'PLACED'
  | 'PREPARING'
  | 'READY'
  | 'SERVED'
  | 'COMPLETED'
  | 'CANCELLED';

export type OrderType = 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY';

export interface OrderItem {
  id: string;
  orderId: string;
  menuItemId: string;
  quantity: number;
  unitPrice: string | number;
  modifiers?: unknown;
  notes?: string | null;
  status: 'PENDING' | 'IN_PROGRESS' | 'READY' | 'SERVED' | 'CANCELLED';
  lineTotal: string | number;
  menuItem?: MenuItem;
}

export interface Order {
  id: string;
  restaurantId: string;
  orderNumber: string;
  type: OrderType;
  status: OrderStatus;
  tableId?: string | null;
  customerId?: string | null;
  waiterId?: string | null;
  guestsCount: number;
  notes?: string | null;
  subtotal: string | number;
  taxAmount: string | number;
  serviceFee: string | number;
  discount: string | number;
  total: string | number;
  placedAt?: string | null;
  completedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
  items?: OrderItem[];
  table?: Table;
}

export type BillStatus = 'OPEN' | 'PARTIALLY_PAID' | 'PAID' | 'REFUNDED' | 'VOID';

export interface Bill {
  id: string;
  restaurantId: string;
  orderId: string;
  billNumber: string;
  subtotal: string | number;
  taxAmount: string | number;
  serviceFee: string | number;
  discount: string | number;
  tip: string | number;
  total: string | number;
  amountPaid: string | number;
  balanceDue: string | number;
  status: BillStatus;
  issuedAt: string;
  paidAt?: string | null;
  payments?: Payment[];
}

export interface Payment {
  id: string;
  billId: string;
  amount: string | number;
  method: 'CASH' | 'CARD' | 'WALLET' | 'ONLINE' | 'BANK_TRANSFER';
  status: 'PENDING' | 'SUCCESS' | 'FAILED' | 'REFUNDED';
  reference?: string | null;
  paidAt: string;
}

export interface Vendor {
  id: string;
  restaurantId: string;
  name: string;
  contactPerson?: string | null;
  email?: string | null;
  phone?: string | null;
  rating?: string | number | null;
  isActive: boolean;
}

export interface Ingredient {
  id: string;
  restaurantId: string;
  name: string;
  unit: string;
  costPerUnit: string | number;
  stockQuantity: string | number;
  reorderLevel: string | number;
  vendorId?: string | null;
  isActive: boolean;
  vendor?: Vendor;
}

export interface Customer {
  id: string;
  restaurantId: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  loyaltyPoints: number;
}

export interface ApiResponse<T> {
  data: T;
  pagination?: { page: number; pageSize: number; total: number; totalPages: number };
}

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
