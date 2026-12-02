"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type RouteViewMode = "grid" | "list";

interface PreferencesState {
  /** Default radius (metres) for nearby searches. */
  nearbyRadius: number;
  /** Default number of rows per page for lists. */
  pageSize: number;
  /** Preferred layout on the route explorer. */
  routeView: RouteViewMode;
  /** Show the "approximate geometry" disclaimer on maps. */
  showGeometryNotice: boolean;
  /** Persist the last map viewport. */
  lastCenter: { lat: number; lng: number } | null;
  setNearbyRadius: (radius: number) => void;
  setPageSize: (size: number) => void;
  setRouteView: (view: RouteViewMode) => void;
  setShowGeometryNotice: (show: boolean) => void;
  setLastCenter: (center: { lat: number; lng: number } | null) => void;
}

/** User preferences, persisted locally (theme is handled by next-themes). */
export const usePreferencesStore = create<PreferencesState>()(
  persist(
    (set) => ({
      nearbyRadius: 1000,
      pageSize: 12,
      routeView: "grid",
      showGeometryNotice: true,
      lastCenter: null,
      setNearbyRadius: (nearbyRadius) => set({ nearbyRadius }),
      setPageSize: (pageSize) => set({ pageSize }),
      setRouteView: (routeView) => set({ routeView }),
      setShowGeometryNotice: (showGeometryNotice) => set({ showGeometryNotice }),
      setLastCenter: (lastCenter) => set({ lastCenter }),
    }),
    {
      name: "tj-preferences",
      storage: createJSONStorage(() => localStorage),
      version: 1,
    },
  ),
);