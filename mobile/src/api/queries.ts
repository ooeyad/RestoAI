import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './client';
import type {
  ApiResponse,
  Bill,
  Customer,
  Ingredient,
  MenuCategory,
  MenuItem,
  Order,
  Restaurant,
  Table,
  Vendor,
} from './types';

// ─── Restaurants ────────────────────────────────
export const useRestaurants = () =>
  useQuery({
    queryKey: ['restaurants'],
    queryFn: () => api.get<ApiResponse<Restaurant[]>>('/restaurants').then((r) => r.data),
  });

export const useRestaurant = (id: string | undefined) =>
  useQuery({
    queryKey: ['restaurant', id],
    queryFn: () => api.get<ApiResponse<Restaurant>>(`/restaurants/${id}`).then((r) => r.data),
    enabled: !!id,
  });

// ─── Menu ───────────────────────────────────────
export const useMenuCategories = (restaurantId?: string) =>
  useQuery({
    queryKey: ['menu-categories', restaurantId],
    queryFn: () =>
      api
        .get<ApiResponse<MenuCategory[]>>('/menu-categories', { query: { restaurantId, isActive: 'true' } })
        .then((r) => r.data),
    enabled: !!restaurantId,
  });

export const useMenuItems = (
  restaurantId?: string,
  filters?: { categoryId?: string; isFeatured?: boolean; q?: string },
) =>
  useQuery({
    queryKey: ['menu-items', restaurantId, filters],
    queryFn: () =>
      api
        .get<ApiResponse<MenuItem[]>>('/menu-items', {
          query: {
            restaurantId,
            categoryId: filters?.categoryId,
            isFeatured: filters?.isFeatured ? 'true' : undefined,
            q: filters?.q,
            isAvailable: 'true',
            pageSize: 100,
          },
        })
        .then((r) => r.data),
    enabled: !!restaurantId,
  });

export const useMenuItem = (id?: string) =>
  useQuery({
    queryKey: ['menu-item', id],
    queryFn: () => api.get<ApiResponse<MenuItem>>(`/menu-items/${id}`).then((r) => r.data),
    enabled: !!id,
  });

// ─── Tables ─────────────────────────────────────
export const useTables = (restaurantId?: string) =>
  useQuery({
    queryKey: ['tables', restaurantId],
    queryFn: () =>
      api.get<ApiResponse<Table[]>>('/tables', { query: { restaurantId, pageSize: 100 } }).then((r) => r.data),
    enabled: !!restaurantId,
    refetchInterval: 10_000,
  });

// ─── Orders ─────────────────────────────────────
export const useOrders = (restaurantId?: string, status?: string) =>
  useQuery({
    queryKey: ['orders', restaurantId, status],
    queryFn: () =>
      api.get<ApiResponse<Order[]>>('/orders', { query: { restaurantId, status, pageSize: 50 } }).then((r) => r.data),
    enabled: !!restaurantId,
    refetchInterval: 10_000,
  });

export const useOrder = (id?: string) =>
  useQuery({
    queryKey: ['order', id],
    queryFn: () => api.get<ApiResponse<Order>>(`/orders/${id}`).then((r) => r.data),
    enabled: !!id,
    refetchInterval: 5_000,
  });

export const useCreateOrder = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: unknown) => api.post<ApiResponse<Order>>('/orders', body).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['orders'] });
      qc.invalidateQueries({ queryKey: ['tables'] });
    },
  });
};

export const useUpdateOrder = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: unknown }) =>
      api.patch<ApiResponse<Order>>(`/orders/${id}`, body).then((r) => r.data),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['orders'] });
      qc.invalidateQueries({ queryKey: ['order', vars.id] });
      qc.invalidateQueries({ queryKey: ['tables'] });
    },
  });
};

// ─── Bills ──────────────────────────────────────
export const useCreateBill = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { orderId: string; tip?: number; cashierId?: string }) =>
      api.post<ApiResponse<Bill>>('/bills', body).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['bills'] }),
  });
};

export const usePayBill = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ billId, body }: { billId: string; body: unknown }) =>
      api.post(`/bills/${billId}/payments`, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['bills'] }),
  });
};

// ─── Inventory / Vendors / Customers ────────────
export const useIngredients = (restaurantId?: string) =>
  useQuery({
    queryKey: ['ingredients', restaurantId],
    queryFn: () =>
      api.get<ApiResponse<Ingredient[]>>('/ingredients', { query: { restaurantId, pageSize: 100 } }).then((r) => r.data),
    enabled: !!restaurantId,
  });

export const useVendors = (restaurantId?: string) =>
  useQuery({
    queryKey: ['vendors', restaurantId],
    queryFn: () =>
      api.get<ApiResponse<Vendor[]>>('/vendors', { query: { restaurantId, pageSize: 100 } }).then((r) => r.data),
    enabled: !!restaurantId,
  });

export const useCustomers = (restaurantId?: string) =>
  useQuery({
    queryKey: ['customers', restaurantId],
    queryFn: () =>
      api.get<ApiResponse<Customer[]>>('/customers', { query: { restaurantId, pageSize: 100 } }).then((r) => r.data),
    enabled: !!restaurantId,
  });

// ─── Waiter calls ──────────────────────────────
import type { WaiterCall } from './types';

export const useWaiterCalls = (restaurantId?: string) =>
  useQuery({
    queryKey: ['waiter-calls', restaurantId],
    queryFn: () =>
      api
        .get<ApiResponse<WaiterCall[]>>('/waiter-calls', { query: { restaurantId, status: 'ACTIVE' } })
        .then((r) => r.data),
    enabled: !!restaurantId,
    refetchInterval: 4_000,
  });

export const useCreateWaiterCall = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { restaurantId: string; tableId: string; reason?: string }) =>
      api.post<ApiResponse<WaiterCall>>('/waiter-calls', body).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['waiter-calls'] }),
  });
};

export const useUpdateWaiterCall = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: { status: 'ACKNOWLEDGED' | 'RESOLVED' | 'CANCELLED'; acknowledgedBy?: string } }) =>
      api.patch<ApiResponse<WaiterCall>>(`/waiter-calls/${id}`, body).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['waiter-calls'] }),
  });
};
