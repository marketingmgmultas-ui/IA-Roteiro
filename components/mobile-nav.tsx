"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_ITEMS } from "@/lib/constants";
import { cn } from "@/lib/utils";

export function MobileNav() {
  const pathname = usePathname();

  return (
    <nav
      className="fixed inset-x-3 bottom-3 z-50 grid rounded-2xl border border-neutral-800 bg-black/95 p-2 backdrop-blur md:hidden"
      style={{ gridTemplateColumns: `repeat(${NAV_ITEMS.length}, minmax(0, 1fr))` }}
    >
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);

        return (
          <Link
            key={item.href}
            href={item.href}
            title={item.title}
            aria-label={item.title}
            className={cn(
              "flex items-center justify-center rounded-xl px-2 py-2 text-muted-foreground",
              active && "bg-neutral-900 text-foreground"
            )}
          >
            <Icon className="h-4 w-4" />
            <span className="sr-only">{item.title}</span>
          </Link>
        );
      })}
    </nav>
  );
}
