"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

interface RecentRoute {
  id: string;
  short_name: string;
  long_name: string;
  description: string;
  color: string;
  text_color: string;
  jumlah_halte: number;
  viewedAt: number;
}

interface RecentStop {
  id: string;
  name: string;
  code: string | null;
  viewedAt: number;
}

interface RecentsState {
  routes: RecentRoute[];
  stops: RecentStop[];
  addRoute: (route: Omit<RecentRoute, "viewedAt">) => void;
  addStop: (stop: Omit<RecentStop, "viewedAt">) => void;
  clear: () => void;
}

const MAX_RECENTS = 8;

/** Recently viewed routes/stops, capped and de-duplicated. */
export const useRecentsStore = create<RecentsState>()(
  persist(
    (set, get) => ({
      routes: [],
      stops: [],

      addRoute: (route) => {
        const entry = { ...route, viewedAt: Date.now() };
        set({
          routes: [
            entry,
            ...get().routes.filter((item) => item.id !== route.id),
          ].slice(0, MAX_RECENTS),
        });
      },

      addStop: (stop) => {
        const entry = { ...stop, viewedAt: Date.now() };
        set({
          stops: [entry, ...get().stops.filter((item) => item.id !== stop.id)].slice(
            0,
            MAX_RECENTS,
          ),
        });
      },

      clear: () => set({ routes: [], stops: [] }),
    }),
    {
      name: "tj-recents",
      storage: createJSONStorage(() => localStorage),
      version: 1,
    },
  ),
);