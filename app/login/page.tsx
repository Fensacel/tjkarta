import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { TramFront } from "lucide-react";
import { LoginForm } from "@/components/auth/login-form";
import { InlineLoader } from "@/components/common/states";
import { DataProvenanceNote } from "@/components/ops/status-badges";

export const metadata: Metadata = {
  title: "Masuk",
  description:
    "Masuk ke portal pengemudi atau dasbor administrator operasional TransJakarta Tracker.",
  robots: { index: false, follow: false },
};

/** Sign-in page for the driver and administrator portals. */
export default function LoginPage() {
  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-center gap-5 py-6">
      <div className="flex flex-col items-center gap-2 text-center">
        <span className="grid size-12 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-sm">
          <TramFront className="size-6" />
        </span>
        <h1 className="font-display text-xl font-semibold tracking-tight">
          Portal Operasional
        </h1>
        <p className="max-w-sm text-sm text-muted-foreground">
          Masuk untuk mengakses portal pengemudi atau dasbor administrator. Penumpang
          tidak memerlukan akun untuk melihat rute dan gangguan layanan publik.
        </p>
      </div>

      <Suspense fallback={<InlineLoader label="Memuat formulir masuk..." />}>
        <LoginForm />
      </Suspense>

      <p className="text-xs text-muted-foreground">
        <Link href="/" className="font-medium text-primary hover:underline">
          Kembali ke aplikasi penumpang
        </Link>
      </p>

      <DataProvenanceNote className="max-w-md text-center text-[11px] leading-relaxed text-muted-foreground" />
    </div>
  );
}