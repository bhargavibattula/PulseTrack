import { create } from 'zustand';
import { api } from '../services/api';
import type { Mill } from '../types';

interface MillState {
  mills: Mill[];
  selectedMillId: string | null;
  loading: boolean;
  error: string | null;
  loadMills: (preferredMillId?: string | null) => Promise<void>;
  setSelectedMillId: (millId: string) => void;
  reset: () => void;
}

export const useMillStore = create<MillState>((set, get) => ({
  mills: [],
  selectedMillId: null,
  loading: false,
  error: null,

  async loadMills(preferredMillId = null) {
    set({ loading: true, error: null });
    try {
      const res = await api.get('/workflows/mills');
      const mills: Mill[] = res.data.data || [];
      const current = get().selectedMillId;
      const validIds = new Set(mills.map((m) => m._id));

      let nextId = current && validIds.has(current) ? current : null;
      if (!nextId && preferredMillId && validIds.has(preferredMillId)) {
        nextId = preferredMillId;
      }
      if (!nextId && mills.length > 0) {
        nextId = mills[0]._id;
      }

      set({ mills, selectedMillId: nextId, error: null });
    } catch (err: any) {
      const msg =
        err?.response?.data?.error?.message ||
        err?.message ||
        'Failed to load mill workflows from server.';
      set({ error: msg });
      throw err;
    } finally {
      set({ loading: false });
    }
  },

  setSelectedMillId(millId) {
    set({ selectedMillId: millId });
  },

  reset() {
    set({ mills: [], selectedMillId: null, loading: false, error: null });
  },
}));
