"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Box,
  Cpu,
  FolderHeart,
  GitCompare,
  Menu,
  MessageSquare,
  Store,
  User,
} from "lucide-react";
import { useState } from "react";
import { NotificationBell } from "@/components/customer/notification-bell";
import { BrandMark } from "@/components/shared/brand-mark";
import { GlobalSearchBar } from "@/components/shared/global-search-bar";
import { ThemeToggle } from "@/components/shared/theme-toggle";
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

const HEADER_LINKS = [
  { href: "/shops", label: "Shops", icon: Store },
  { href: "/builder", label: "PC Builder", icon: Cpu },
  { href: "/visualizer", label: "3D View", icon: Box },
  { href: "/components", label: "Components", icon: Cpu },
  { href: "/compare", label: "Compare", icon: GitCompare },
  { href: "/my-builds", label: "My Builds", icon: FolderHeart },
  { href: "/my-enquiries", label: "My Enquiries", icon: MessageSquare },
];

export function CustomerHeader() {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur-xs">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6 md:h-16 lg:px-8">
        <div className="flex min-w-0 items-center gap-2">
          <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
            <SheetTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="lg:hidden"
                aria-label="Open navigation menu"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left">
              <SheetHeader>
                <SheetTitle>BuildMyRig Navigation</SheetTitle>
                <SheetDescription>
                  Browse shops, configure custom PCs, and review saved enquiries.
                </SheetDescription>
              </SheetHeader>
              <nav aria-label="Mobile drawer navigation" className="mt-2 flex flex-col gap-1">
                {HEADER_LINKS.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setDrawerOpen(false)}
                      className={cn(
                        "flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                        active
                          ? "bg-info-bg text-primary"
                          : "text-secondary-foreground hover:bg-surface-elevated",
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
                <div className="my-2 border-t border-border" />
                <Link
                  href="/notifications"
                  onClick={() => setDrawerOpen(false)}
                  className="flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-secondary-foreground hover:bg-surface-elevated"
                >
                  <Bell className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Notifications</span>
                </Link>
                <Link
                  href="/account"
                  onClick={() => setDrawerOpen(false)}
                  className="flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-secondary-foreground hover:bg-surface-elevated"
                >
                  <User className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Account</span>
                </Link>
                <Link
                  href="/shop/login"
                  onClick={() => setDrawerOpen(false)}
                  className="flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-surface-elevated"
                >
                  <Store className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Shop Owner Portal</span>
                </Link>
              </nav>
            </SheetContent>
          </Sheet>

          <BrandMark href="/" />
        </div>

        <nav
          aria-label="Primary customer navigation"
          className="hidden items-center gap-0.5 lg:flex"
        >
          {HEADER_LINKS.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "inline-flex min-h-11 items-center whitespace-nowrap rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-info-bg text-primary"
                    : "text-secondary-foreground hover:bg-surface-elevated hover:text-foreground",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5">
          <GlobalSearchBar
            targetPath="/search"
            storageKey="buildmyrig_recent_searches_customer"
            placeholder="Search shops, components, builds..."
          />
          <NotificationBell />
          <ThemeToggle />
          <Button variant="outline" size="icon" asChild className="lg:hidden">
            <Link href="/account" aria-label="Account">
              <User className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild className="hidden lg:inline-flex">
            <Link href="/account">
              <User className="h-4 w-4" aria-hidden="true" />
              <span>Account</span>
            </Link>
          </Button>
        </div>
      </div>
    </header>
  );
}
