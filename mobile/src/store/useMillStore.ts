import { create } from 'zustand';
import { api } from '../services/api';
import type { Mill } from '../types';

interface MillState {
  mills: Mill[];
  selectedMillId: string | null;
  loading: boolean;
  loadMills: (preferredMillId?: string | null) => Promise<void>;
  setSelectedMillId: (millId: string) => void;
  reset: () => void;
}

export const useMillStore = create<MillState>((set, get) => ({
  mills: [],
  selectedMillId: null,
  loading: false,

  async loadMills(preferredMillId = null) {
    set({ loading: true });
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

      set({ mills, selectedMillId: nextId });
    } finally {
      set({ loading: false });
    }
  },

  setSelectedMillId(millId) {
    set({ selectedMillId: millId });
  },

  reset() {
    set({ mills: [], selectedMillId: null, loading: false });
  },
}));
