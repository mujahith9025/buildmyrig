"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Cpu, FolderHeart, MessageSquare, Store } from "lucide-react";
import { cn } from "@/lib/utils";

const MOBILE_DOCK_ITEMS = [
  { href: "/shops", label: "Shops", icon: Store },
  { href: "/builder", label: "Builder", icon: Cpu },
  { href: "/my-builds", label: "Builds", icon: FolderHeart },
  { href: "/my-enquiries", label: "Enquiries", icon: MessageSquare },
];

export function CustomerMobileDock() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Bottom customer navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xs md:hidden"
    >
      <div className="grid grid-cols-4">
        {MOBILE_DOCK_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex min-h-14 flex-col items-center justify-center gap-1 px-1 py-1.5 text-[11px] font-medium transition-colors",
                active ? "text-primary" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span className="max-w-full truncate">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
