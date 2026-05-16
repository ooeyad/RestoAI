import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { MenuItem } from '@/api/types';

export interface CartLine {
  menuItem: MenuItem;
  quantity: number;
  modifiers: { name: string; priceDelta: number }[];
  notes?: string;
}

interface CartState {
  restaurantId: string | null;
  tableId: string | null;
  lines: CartLine[];
  setContext: (ctx: { restaurantId?: string; tableId?: string | null }) => void;
  add: (line: CartLine) => void;
  updateQty: (menuItemId: string, qty: number) => void;
  remove: (menuItemId: string) => void;
  clear: () => void;
  subtotal: () => number;
  count: () => number;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      restaurantId: null,
      tableId: null,
      lines: [],
      setContext: ({ restaurantId, tableId }) =>
        set((s) => ({
          restaurantId: restaurantId ?? s.restaurantId,
          tableId: tableId ?? s.tableId,
        })),
      add: (line) =>
        set((s) => {
          const existing = s.lines.findIndex((l) => l.menuItem.id === line.menuItem.id);
          if (existing >= 0) {
            const next = [...s.lines];
            next[existing] = { ...next[existing], quantity: next[existing].quantity + line.quantity };
            return { lines: next };
          }
          return { lines: [...s.lines, line] };
        }),
      updateQty: (menuItemId, qty) =>
        set((s) => ({
          lines: s.lines
            .map((l) => (l.menuItem.id === menuItemId ? { ...l, quantity: Math.max(0, qty) } : l))
            .filter((l) => l.quantity > 0),
        })),
      remove: (menuItemId) =>
        set((s) => ({ lines: s.lines.filter((l) => l.menuItem.id !== menuItemId) })),
      clear: () => set({ lines: [] }),
      subtotal: () =>
        get().lines.reduce((s, l) => {
          const base = Number(l.menuItem.price);
          const mods = l.modifiers.reduce((m, x) => m + x.priceDelta, 0);
          return s + (base + mods) * l.quantity;
        }, 0),
      count: () => get().lines.reduce((s, l) => s + l.quantity, 0),
    }),
    {
      name: 'restoai-cart',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
