import { Sidebar } from "@/components/sidebar";
import { MobileNav } from "@/components/mobile-nav";

export default function DashboardLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <main className="mg-surface flex min-h-screen">
      <Sidebar />
      <section className="flex min-w-0 flex-1 flex-col pb-24 md:pb-0">{children}</section>
      <MobileNav />
    </main>
  );
}
