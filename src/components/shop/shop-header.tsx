"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { useState } from "react";
import { BrandMark } from "@/components/shared/brand-mark";
import { GlobalSearchBar } from "@/components/shared/global-search-bar";
import { LogoutButton } from "@/components/shared/logout-button";
import { StatusBadge } from "@/components/shared/status-badge";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { SHOP_NAV_ITEMS } from "@/components/shop/shop-nav";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

export function ShopHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur-md">
      <div className="flex h-14 items-center justify-between gap-2 px-4 sm:px-6 lg:h-16">
        <div className="flex min-w-0 items-center gap-2">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="lg:hidden"
                aria-label="Open shop navigation menu"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left">
              <SheetHeader>
                <SheetTitle>Shop Owner Portal</SheetTitle>
                <SheetDescription>
                  Manage enquiries, component stock availability, and shop details.
                </SheetDescription>
              </SheetHeader>
              <nav aria-label="Shop mobile drawer navigation" className="mt-2 flex flex-col gap-1">
                {SHOP_NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setOpen(false)}
                      className={cn(
                        "flex min-h-11 items-center gap-3 rounded-lg border px-3 py-2 text-sm font-medium transition-colors",
                        active
                          ? "border-primary/25 bg-primary/10 font-semibold text-primary"
                          : "border-transparent text-secondary-foreground hover:bg-surface-elevated",
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </SheetContent>
          </Sheet>

          <BrandMark href="/shop/dashboard" subtitle="Shop Portal" className="lg:hidden" />
          <div className="hidden items-center gap-2.5 lg:flex">
            <span className="font-display text-sm font-semibold text-foreground">
              Partner Shop Operations
            </span>
            <StatusBadge status="LIVE" />
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <GlobalSearchBar
            targetPath="/shop/search"
            storageKey="buildmyrig_recent_searches_shop"
            placeholder="Search enquiries, stock, customers..."
          />
          <Button variant="outline" size="sm" asChild className="hidden sm:inline-flex">
            <Link href="/">Customer View</Link>
          </Button>
          <LogoutButton redirectTo="/shop/login" size="sm" className="hidden sm:inline-flex" />
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
