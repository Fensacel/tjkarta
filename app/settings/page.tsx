import type { Metadata } from "next";
import { SettingsScreen } from "@/components/settings/settings-screen";

export const metadata: Metadata = {
  title: "Pengaturan",
  description:
    "Atur tema, radius pencarian halte, jumlah baris, dan kelola simpanan serta riwayat di perangkat ini.",
};

export default function SettingsPage() {
  return <SettingsScreen />;
}