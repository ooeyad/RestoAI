import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type Role = 'diner' | 'waiter' | 'kitchen' | 'tables' | 'manager';

interface RoleState {
  role: Role | null;
  restaurantId: string | null;
  /** Persisted per-device table — set during diner setup, locked by Tables Manager. */
  tableId: string | null;
  tableName: string | null;
  /** When true, only a Tables Manager login can change the device's table. */
  locked: boolean;
  setRole: (role: Role) => void;
  setRestaurantId: (id: string) => void;
  setTable: (id: string | null, name: string | null, lock?: boolean) => void;
  setLocked: (locked: boolean) => void;
  reset: () => void;
}

export const useRoleStore = create<RoleState>()(
  persist(
    (set) => ({
      role: null,
      restaurantId: null,
      tableId: null,
      tableName: null,
      locked: false,
      setRole: (role) => set({ role }),
      setRestaurantId: (restaurantId) => set({ restaurantId }),
      setTable: (tableId, tableName, lock) =>
        set((s) => ({
          tableId,
          tableName,
          locked: lock !== undefined ? lock : s.locked,
        })),
      setLocked: (locked) => set({ locked }),
      reset: () => set({ role: null }),
    }),
    {
      name: 'restoai-role',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
