import {
  Activity,
  BarChart3,
  Bus,
  BusFront,
  History,
  LayoutDashboard,
  LifeBuoy,
  MapPin,
  Navigation,
  Route,
  Settings,
  ShieldCheck,
  TriangleAlert,
  Users,
  Wallet,
  Wrench,
  type LucideIcon,
} from "lucide-react";

/**
 * Sidebar grouping used by the desktop command rail.
 *
 * The sections mirror the operational areas of the platform: overview
 * (dashboard + live map), transport (GTFS network), operations (fleet, drivers,
 * incidents, maintenance) and analytics (derived reporting).
 */
export type NavGroupId = "ikhtisar" | "transportasi" | "operasional" | "analitik" | "sistem";

export interface NavItem {
  href: string;
  label: string;
  description: string;
  icon: LucideIcon;
  /** Sidebar group this entry belongs to. */
  group: NavGroupId;
  /** Show in the mobile bottom navigation bar. */
  primary?: boolean;
  /** Only render for these roles. Omitted = visible to everyone. */
  roles?: Array<"PASSENGER" | "DRIVER" | "ADMIN">;
}

export const NAV_GROUP_ORDER: NavGroupId[] = [
  "ikhtisar",
  "transportasi",
  "operasional",
  "analitik",
  "sistem",
];

export const NAV_GROUP_LABELS: Record<NavGroupId, string> = {
  ikhtisar: "Ikhtisar",
  transportasi: "Transportasi",
  operasional: "Operasional",
  analitik: "Analitik",
  sistem: "Sistem",
};

/** Single source of truth for the sidebar, the mobile drawer and the topbar. */
export const NAV_ITEMS: NavItem[] = [
  {
    href: "/",
    label: "Dasbor",
    description: "Ringkasan operasional & kondisi jaringan",
    icon: LayoutDashboard,
    group: "ikhtisar",
    primary: true,
  },
  {
    href: "/live",
    label: "Peta Langsung",
    description: "Simulasi armada di koridor GTFS",
    icon: Navigation,
    group: "ikhtisar",
    primary: true,
  },
  {
    href: "/routes",
    label: "Rute & Koridor",
    description: "Semua koridor & layanan",
    icon: Bus,
    group: "transportasi",
    primary: true,
  },
  {
    href: "/stops",
    label: "Halte",
    description: "Cari halte & halte terdekat",
    icon: MapPin,
    group: "transportasi",
    primary: true,
  },
  {
    href: "/journey-planner",
    label: "Rencana Perjalanan",
    description: "Rute langsung & satu transit",
    icon: Route,
    group: "transportasi",
  },
  {
    href: "/fares",
    label: "Tarif",
    description: "Tarif GTFS & aturan transfer",
    icon: Wallet,
    group: "transportasi",
  },
  {
    href: "/fleet",
    label: "Pemantauan Armada",
    description: "Status operasional & posisi terakhir dilaporkan",
    icon: BusFront,
    group: "operasional",
    primary: true,
  },
  {
    href: "/incidents",
    label: "Gangguan Layanan",
    description: "Insiden terverifikasi & dampak rute",
    icon: TriangleAlert,
    group: "operasional",
  },
  {
    href: "/admin/fleet",
    label: "Manajemen Armada",
    description: "Tabel armada, filter & peta posisi terakhir",
    icon: BusFront,
    group: "operasional",
    roles: ["ADMIN"],
  },
  {
    href: "/admin/drivers",
    label: "Pengemudi",
    description: "Akun, penugasan bus & roster",
    icon: Users,
    group: "operasional",
    roles: ["ADMIN"],
  },
  {
    href: "/admin/incidents",
    label: "Verifikasi Insiden",
    description: "Antrean verifikasi laporan lapangan",
    icon: ShieldCheck,
    group: "operasional",
    roles: ["ADMIN"],
  },
  {
    href: "/admin/maintenance",
    label: "Perawatan",
    description: "Servis terjadwal & perbaikan",
    icon: Wrench,
    group: "operasional",
    roles: ["ADMIN"],
  },
  {
    href: "/admin/buses",
    label: "Registrasi Bus",
    description: "Daftar bus & pendaftaran armada",
    icon: Bus,
    group: "operasional",
    roles: ["ADMIN"],
  },
  {
    href: "/driver",
    label: "Portal Pengemudi",
    description: "Shift, status bus & laporan insiden",
    icon: Navigation,
    group: "operasional",
    roles: ["DRIVER"],
  },
  {
    href: "/analytics",
    label: "Analitik Operasional",
    description: "Sebaran status, insiden & perawatan",
    icon: BarChart3,
    group: "analitik",
    roles: ["ADMIN"],
  },
  {
    href: "/admin/audit",
    label: "Riwayat Aktivitas",
    description: "Jejak audit tindakan petugas",
    icon: History,
    group: "analitik",
    roles: ["ADMIN"],
  },
  {
    href: "/overview",
    label: "Cakupan Data GTFS",
    description: "Rute, halte, jenis layanan & tarif",
    icon: Activity,
    group: "analitik",
  },
  {
    href: "/admin",
    label: "Dasbor Administrator",
    description: "Armada, pengemudi, insiden & perawatan",
    icon: ShieldCheck,
    group: "sistem",
    roles: ["ADMIN"],
  },
  {
    href: "/settings",
    label: "Pengaturan",
    description: "Tema, radius pencarian & data",
    icon: Settings,
    group: "sistem",
  },
  {
    href: "/help",
    label: "Bantuan & Dukungan",
    description: "Sumber data, status & kontak operasional",
    icon: LifeBuoy,
    group: "sistem",
  },
];

export const PRIMARY_NAV_ITEMS = NAV_ITEMS.filter((item) => item.primary);

/** Navigation entries visible to one role (null = anonymous visitor). */
export function navItemsForRole(role: string | null | undefined): NavItem[] {
  return NAV_ITEMS.filter((item) => !item.roles || (role && item.roles.includes(role as never)));
}

/** Resolve the active navigation entry for a pathname. */
export function isActivePath(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Sidebar groups, in order, filtered to the entries a role may see. */
export function navGroupsForRole(
  role: string | null | undefined,
): { id: NavGroupId; label: string; items: NavItem[] }[] {
  const items = navItemsForRole(role);

  return NAV_GROUP_ORDER.map((id) => ({
    id,
    label: NAV_GROUP_LABELS[id],
    items: items.filter((item) => item.group === id),
  })).filter((group) => group.items.length > 0);
}

/** Deepest navigation entry matching a pathname, used for breadcrumbs. */
export function navItemForPath(pathname: string): NavItem | undefined {
  return [...NAV_ITEMS]
    .sort((a, b) => b.href.length - a.href.length)
    .find((item) => isActivePath(pathname, item.href));
}