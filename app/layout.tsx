import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { AppShell } from "@/components/layout/app-shell";
import { AppProviders } from "@/providers/app-providers";
import "./globals.css";

/** Inter carries every interface surface; JetBrains Mono carries telemetry figures. */
const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-jetbrains",
});

export const metadata: Metadata = {
  title: {
    default: "TransJakarta Tracker & Journey Planner",
    template: "%s • TransJakarta Tracker",
  },
  description:
    "Peta simulasi armada, rute, halte, tarif, dan rencana perjalanan TransJakarta dari umpan GTFS statis PT Transportasi Jakarta.",
  applicationName: "TransJakarta Tracker",
  keywords: [
    "TransJakarta",
    "GTFS",
    "halte",
    "rute",
    "tarif",
    "jakarta",
    "transportasi",
  ],
  openGraph: {
    title: "TransJakarta Tracker & Journey Planner",
    description:
      "Rute, halte, tarif, dan rencana perjalanan TransJakarta berdasarkan data GTFS resmi.",
    locale: "id_ID",
    type: "website",
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F5F6F8" },
    { media: "(prefers-color-scheme: dark)", color: "#101114" },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="id"
      className={`${inter.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body className="font-sans">
        <AppProviders>
          <AppShell>{children}</AppShell>
        </AppProviders>
      </body>
    </html>
  );
}