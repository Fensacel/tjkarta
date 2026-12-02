"use client";

import { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Terjadi kesalahan pada antarmuka:", error);
  }, [error]);

  return (
    <div className="mx-auto flex max-w-lg flex-col items-center gap-4 py-20 text-center">
      <span className="grid size-14 place-items-center rounded-2xl bg-destructive/10 text-destructive">
        <AlertTriangle className="size-6" />
      </span>
      <h1 className="font-display text-xl font-semibold tracking-tight">
        Terjadi kesalahan
      </h1>
      <p className="text-sm text-muted-foreground">
        {error.message || "Kami tidak dapat memuat halaman ini saat ini."}
      </p>
      <Button onClick={reset}>
        <RotateCcw className="size-4" />
        Coba lagi
      </Button>
    </div>
  );
}