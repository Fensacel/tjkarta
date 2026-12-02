import { GlobalSearch } from "@/components/layout/global-search";
import { MobileNav } from "@/components/layout/mobile-nav";
import { NavDrawer } from "@/components/layout/nav-drawer";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";

/** Application chrome: desktop command rail, sticky topbar, mobile drawer + bottom nav. */
export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh bg-background">
      <Sidebar />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 pb-24 pt-5 sm:px-6 sm:pb-10 lg:pt-6">
          {children}
        </main>
      </div>

      <MobileNav />
      <NavDrawer />
      <GlobalSearch />
    </div>
  );
}