import Link from "next/link";
import { Bus, Compass } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center gap-4 py-20 text-center">
      <span className="grid size-14 place-items-center rounded-2xl bg-accent text-accent-foreground">
        <Compass className="size-6" />
      </span>
      <h1 className="font-display text-xl font-semibold tracking-tight">
        Halaman tidak ditemukan
      </h1>
      <p className="text-sm text-muted-foreground">
        Tautan yang Anda buka tidak tersedia. Coba telusuri rute atau halte langsung
        dari daftar.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button asChild>
          <Link href="/routes">
            <Bus className="size-4" />
            Jelajahi rute
          </Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href="/">Kembali ke ringkasan</Link>
        </Button>
      </div>
    </div>
  );
}