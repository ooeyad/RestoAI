import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type UserRole = 'OWNER' | 'MANAGER' | 'CHEF' | 'WAITER' | 'CASHIER' | 'CUSTOMER';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  restaurantId?: string | null;
  avatarUrl?: string | null;
}

interface AuthState {
  token: string | null;
  user: AuthUser | null;
  setSession: (token: string, user: AuthUser) => void;
  clear: () => void;
  isManager: () => boolean;
  isWaiterOrAbove: () => boolean;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      token: null,
      user: null,
      setSession: (token, user) => set({ token, user }),
      clear: () => set({ token: null, user: null }),
      isManager: () => {
        const r = get().user?.role;
        return r === 'OWNER' || r === 'MANAGER';
      },
      isWaiterOrAbove: () => {
        const r = get().user?.role;
        return r === 'OWNER' || r === 'MANAGER' || r === 'WAITER' || r === 'CHEF' || r === 'CASHIER';
      },
    }),
    {
      name: 'restoai-auth',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
