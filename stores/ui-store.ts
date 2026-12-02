"use client";

import { create } from "zustand";

interface UiState {
  /** Global search dialog. */
  searchOpen: boolean;
  /** Mobile navigation drawer. */
  navOpen: boolean;
  /** Currently previewed stop, shared between map and stop lists. */
  activeStopId: string | null;
  setSearchOpen: (open: boolean) => void;
  setNavOpen: (open: boolean) => void;
  setActiveStopId: (id: string | null) => void;
}

/** Ephemeral UI state (not persisted). */
export const useUiStore = create<UiState>((set) => ({
  searchOpen: false,
  navOpen: false,
  activeStopId: null,
  setSearchOpen: (searchOpen) => set({ searchOpen }),
  setNavOpen: (navOpen) => set({ navOpen }),
  setActiveStopId: (activeStopId) => set({ activeStopId }),
}));