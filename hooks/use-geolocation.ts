"use client";

import * as React from "react";
import { toast } from "sonner";

export interface GeolocationState {
  position: { lat: number; lng: number; accuracy: number } | null;
  error: string | null;
  loading: boolean;
}

interface UseGeolocationOptions {
  /** Ask for the position immediately on mount. */
  immediate?: boolean;
  enableHighAccuracy?: boolean;
}

/**
 * Thin wrapper around the browser Geolocation API with explicit permission
 * handling. No coordinates ever leave the device except as query parameters
 * to our own /api routes.
 */
export function useGeolocation(options: UseGeolocationOptions = {}) {
  const { immediate = false, enableHighAccuracy = false } = options;

  const [state, setState] = React.useState<GeolocationState>({
    position: null,
    error: null,
    loading: false,
  });

  const request = React.useCallback(
    (silent = false) =>
      new Promise<{ lat: number; lng: number; accuracy: number } | null>((resolve) => {
        if (typeof window === "undefined" || !("geolocation" in navigator)) {
          const message = "Perangkat ini tidak mendukung geolokasi.";
          setState({ position: null, error: message, loading: false });
          if (!silent) toast.error(message);
          resolve(null);
          return;
        }

        setState((prev) => ({ ...prev, loading: true, error: null }));

        navigator.geolocation.getCurrentPosition(
          (result) => {
            const position = {
              lat: result.coords.latitude,
              lng: result.coords.longitude,
              accuracy: result.coords.accuracy,
            };
            setState({ position, error: null, loading: false });
            resolve(position);
          },
          (error) => {
            const message =
              error.code === error.PERMISSION_DENIED
                ? "Izin lokasi ditolak. Aktifkan akses lokasi untuk melihat halte terdekat."
                : error.code === error.TIMEOUT
                  ? "Waktu permintaan lokasi habis. Coba lagi."
                  : "Lokasi tidak tersedia saat ini.";
            setState({ position: null, error: message, loading: false });
            if (!silent) toast.error(message);
            resolve(null);
          },
          { enableHighAccuracy, timeout: 12_000, maximumAge: 60_000 },
        );
      }),
    [enableHighAccuracy],
  );

  React.useEffect(() => {
    if (!immediate) return;
    void request(true);
  }, [immediate, request]);

  return { ...state, request };
}