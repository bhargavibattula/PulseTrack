import { create } from 'zustand';
import { api, tokenStorage } from '../services/api';
import { useMillStore } from './useMillStore';
import type { AuthUser } from '../types';

interface AuthState {
  user: AuthUser | null;
  isLoading: boolean;
  isHydrated: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  hydrate: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isLoading: false,
  isHydrated: false,

  async login(email, password) {
    set({ isLoading: true });
    try {
      const { data } = await api.post('/auth/login', { email, password });
      await tokenStorage.setTokens(data.data.access_token, data.data.refresh_token);
      const user = data.data.user;
      const preferredUnit = typeof user?.unit === 'string' ? user.unit : user?.unit?._id;
      try {
        await useMillStore.getState().loadMills(preferredUnit);
      } catch (millErr) {
        await tokenStorage.clear();
        throw millErr;
      }
      set({ user });
    } finally {
      set({ isLoading: false });
    }
  },

  async logout() {
    try {
      await api.post('/auth/logout');
    } catch {
      // best-effort; clear local session regardless
    }
    await tokenStorage.clear();
    useMillStore.getState().reset();
    set({ user: null });
  },

  async hydrate() {
    try {
      const token = await tokenStorage.getAccessToken();
      if (!token) return set({ user: null, isHydrated: true });
      const { data } = await api.get('/auth/me');
      const user = data.data;
      set({ user, isHydrated: true });
      const preferredUnit = typeof user?.unit === 'string' ? user.unit : user?.unit?._id;
      await useMillStore.getState().loadMills(preferredUnit);
    } catch {
      await tokenStorage.clear();
      useMillStore.getState().reset();
      set({ user: null, isHydrated: true });
    }
  },
}));
