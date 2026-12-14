"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SHOP_NAV_ITEMS } from "@/components/shop/shop-nav";
import { cn } from "@/lib/utils";

export function ShopMobileDock() {
  const pathname = usePathname();
  const dockItems = SHOP_NAV_ITEMS.filter((item) => item.dock);

  return (
    <nav
      aria-label="Shop bottom navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
    >
      <div className="grid grid-cols-4">
        {dockItems.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg px-1 py-1.5 text-[11px] font-medium transition-colors",
                active
                  ? "bg-primary/10 font-semibold text-primary"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span className="max-w-full truncate">{item.shortLabel}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
