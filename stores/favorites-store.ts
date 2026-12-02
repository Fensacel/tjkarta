"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

export interface FavoriteRoute {
  id: string;
  short_name: string;
  long_name: string;
  description: string;
  color: string;
  text_color: string;
  jumlah_halte: number;
  addedAt: number;
}

export interface FavoriteStop {
  id: string;
  name: string;
  code: string | null;
  lat: number;
  lng: number;
  addedAt: number;
}

interface FavoritesState {
  routes: FavoriteRoute[];
  stops: FavoriteStop[];
  toggleRoute: (route: FavoriteRoute) => boolean;
  toggleStop: (stop: FavoriteStop) => boolean;
  removeRoute: (id: string) => void;
  removeStop: (id: string) => void;
  isRouteFavorite: (id: string) => boolean;
  isStopFavorite: (id: string) => boolean;
  clearAll: () => void;
}

/**
 * Favourite routes and stops, persisted to localStorage so preferences
 * survive reloads without any backend.
 */
export const useFavoritesStore = create<FavoritesState>()(
  persist(
    (set, get) => ({
      routes: [],
      stops: [],

      toggleRoute: (route) => {
        const exists = get().routes.some((item) => item.id === route.id);
        set({
          routes: exists
            ? get().routes.filter((item) => item.id !== route.id)
            : [{ ...route, addedAt: Date.now() }, ...get().routes],
        });
        return !exists;
      },

      toggleStop: (stop) => {
        const exists = get().stops.some((item) => item.id === stop.id);
        set({
          stops: exists
            ? get().stops.filter((item) => item.id !== stop.id)
            : [{ ...stop, addedAt: Date.now() }, ...get().stops],
        });
        return !exists;
      },

      removeRoute: (id) =>
        set({ routes: get().routes.filter((item) => item.id !== id) }),
      removeStop: (id) =>
        set({ stops: get().stops.filter((item) => item.id !== id) }),
      isRouteFavorite: (id) => get().routes.some((item) => item.id === id),
      isStopFavorite: (id) => get().stops.some((item) => item.id === id),
      clearAll: () => set({ routes: [], stops: [] }),
    }),
    {
      name: "tj-favorites",
      storage: createJSONStorage(() => localStorage),
      version: 1,
    },
  ),
);