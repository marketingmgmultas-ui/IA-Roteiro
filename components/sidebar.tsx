"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_ITEMS, APP_NAME } from "@/lib/constants";
import { cn } from "@/lib/utils";

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="hidden h-screen w-20 shrink-0 border-r border-neutral-800 bg-black/90 p-3 backdrop-blur md:flex md:flex-col md:items-center">
      <Link
        href="/chat"
        title={APP_NAME}
        aria-label={APP_NAME}
        className="mb-6 flex h-12 w-12 items-center justify-center overflow-hidden rounded-2xl border border-neutral-800 bg-black  transition hover:bg-neutral-900"
      >
        <Image
          src="/mg-multas-logo.svg"
          alt=""
          width={48}
          height={48}
          className="h-full w-full object-contain p-1.5"
          priority
        />
      </Link>

      <nav className="flex w-full flex-col items-center gap-2">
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
                "flex h-11 w-11 items-center justify-center rounded-2xl text-muted-foreground transition hover:bg-neutral-900 hover:text-foreground",
                active && "bg-neutral-900 text-foreground "
              )}
            >
              <Icon className="h-5 w-5" />
              <span className="sr-only">{item.title}</span>
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
