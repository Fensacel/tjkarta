import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, Database, LifeBuoy, ShieldCheck, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/common/page-header";
import { AttributionNote } from "@/components/common/attribution-note";

export const metadata: Metadata = {
  title: "Bantuan & Dukungan",
  description:
    "Sumber data, arti status operasional, dan batasan TransJakarta Command: GTFS statis, simulasi armada, dan basis data operasi.",
};

const DATA_SOURCES = [
  {
    title: "GTFS statis PT Transportasi Jakarta",
    badge: "Resmi",
    tone: "success" as const,
    body: "Rute, halte, tarif, jadwal, dan geometri koridor (`shapes.txt`) dibaca langsung dari umpan GTFS di folder `file_gtfs/`. Tidak ada kunci API dan tidak ada jaringan yang dibutuhkan.",
  },
  {
    title: "Simulasi armada",
    badge: "Demonstrasi",
    tone: "warning" as const,
    body: "Posisi bus dihitung deterministik dari jadwal dan geometri koridor. Angka ini bukan GPS dan tidak boleh dipakai untuk keputusan operasional lapangan.",
  },
  {
    title: "Basis data operasi",
    badge: "Internal",
    tone: "accent" as const,
    body: "Status bus, insiden, pengemudi, perawatan, dan jejak audit disimpan pada PostgreSQL terpisah dari GTFS. Baris hasil seed ditandai sebagai data demonstrasi.",
  },
];

const STATUSES = [
  { label: "Beroperasi", meaning: "Bus bertugas pada koridor yang ditugaskan." },
  { label: "Istirahat", meaning: "Bus berhenti sementara di antara perjalanan." },
  { label: "Isi bahan bakar", meaning: "Bus berada di fasilitas bahan bakar." },
  { label: "Pengisian daya", meaning: "Bus listrik berada di titik pengisian." },
  { label: "Perawatan", meaning: "Bus sedang dirawat atau menunggu perawatan." },
  { label: "Rusak", meaning: "Bus tidak dapat dioperasikan sampai diperbaiki." },
  { label: "Tidak beroperasi", meaning: "Bus tidak dijadwalkan untuk layanan." },
];

const FAQ = [
  {
    question: "Apakah peta menampilkan posisi bus sungguhan?",
    answer:
      "Tidak. TransJakarta Command tidak memiliki akses ke feed GPS resmi. Posisi pada peta adalah simulasi deterministik dari jadwal statis; panel armada selalu menyebutkan sumber dan sifat datanya.",
  },
  {
    question: "Mengapa beberapa KPI menampilkan tanda pisah?",
    answer:
      "Seluruh KPI armada dihitung dari basis data operasi dan hanya tersedia untuk akun administrator. Tanpa sesi yang berwenang, antarmuka menampilkan status tidak tersedia alih-alih angka contoh.",
  },
  {
    question: "Dari mana insiden pada dasbor berasal?",
    answer:
      "Hanya insiden yang telah diverifikasi dan ditandai publik oleh administrator. Laporan pengemudi masuk lebih dulu ke antrean verifikasi di /admin/incidents.",
  },
  {
    question: "Bagaimana cara memperbarui data?",
    answer:
      "GTFS dibaca ulang setiap proses server dimulai. Data operasi diperbarui melalui portal pengemudi dan dasbor administrator; dasbor dan tabel aktivitas memuat ulang otomatis setiap 20-30 detik.",
  },
];

/** Static help page: sources of truth, status glossary and support routing. */
export default function HelpPage() {
  return (
    <div className="space-y-5">
      <PageHeader
        title="Bantuan & Dukungan"
        description="Penjelasan sumber data, arti status, dan batasan platform agar setiap angka dapat ditelusuri."
      >
        <Button asChild variant="outline" size="sm">
          <Link href="/overview">
            <Database className="size-4" />
            Cakupan data
          </Link>
        </Button>
      </PageHeader>

      <section className="grid gap-3 md:grid-cols-3">
        {DATA_SOURCES.map((source) => (
          <article key={source.title} className="tj-card flex flex-col gap-2 p-4">
            <div className="flex items-start gap-2">
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
                <Database className="size-4" />
              </span>
              <div className="min-w-0">
                <h2 className="font-display text-title-md leading-snug">{source.title}</h2>
                <Badge variant={source.tone} className="mt-1">
                  {source.badge}
                </Badge>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">{source.body}</p>
          </article>
        ))}
      </section>

      <section className="grid gap-3 lg:grid-cols-2">
        <article className="tj-card p-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="size-4 text-status-active" />
            <h2 className="font-display text-title-md">Arti status armada</h2>
          </div>
          <dl className="mt-3 divide-y divide-border text-xs">
            {STATUSES.map((status) => (
              <div key={status.label} className="flex items-start justify-between gap-3 py-2">
                <dt className="shrink-0 font-medium">{status.label}</dt>
                <dd className="text-right text-muted-foreground">{status.meaning}</dd>
              </div>
            ))}
          </dl>
        </article>

        <article className="tj-card p-4">
          <div className="flex items-center gap-2">
            <BookOpen className="size-4 text-status-info" />
            <h2 className="font-display text-title-md">Pertanyaan yang sering diajukan</h2>
          </div>
          <dl className="mt-3 space-y-3 text-xs">
            {FAQ.map((item) => (
              <div key={item.question}>
                <dt className="font-medium">{item.question}</dt>
                <dd className="mt-0.5 leading-relaxed text-muted-foreground">{item.answer}</dd>
              </div>
            ))}
          </dl>
        </article>
      </section>

      <section className="tj-card flex flex-wrap items-center gap-3 p-4">
        <span className="grid size-9 place-items-center rounded-xl bg-muted text-muted-foreground">
          <LifeBuoy className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-title-md">Butuh bantuan operasional?</h2>
          <p className="text-xs text-muted-foreground">
            Gunakan menu notifikasi untuk melihat laporan terbaru, atau buka antrean verifikasi
            insiden bila Anda memiliki akses administrator.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm" variant="outline">
            <Link href="/incidents">
              <TriangleAlert />
              Gangguan layanan
            </Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/settings">
              Pengaturan
              <ArrowRight />
            </Link>
          </Button>
        </div>
      </section>

      <AttributionNote />
    </div>
  );
}