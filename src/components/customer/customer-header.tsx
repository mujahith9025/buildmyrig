"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Bell, Menu, Plus, Search, Store, User } from "lucide-react";
import { useEffect, useState } from "react";
import {
  CUSTOMER_BUILDER_CTA,
  CUSTOMER_DESKTOP_NAV_LINKS,
  isNavItemActive,
} from "@/components/customer/customer-nav-items";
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

const GLASS_ICON_BTN =
  "border-[#d8d4d0] bg-white/85 text-[#0b0b0b] hover:bg-[#e7e3e0] hover:text-[#0b0b0b] hover:border-[#9d9a97] dark:border-[rgb(250_247_245/0.22)] dark:bg-[rgb(250_247_245/0.07)] dark:text-[#faf7f5] dark:hover:bg-[rgb(250_247_245/0.16)] dark:hover:text-[#faf7f5] dark:hover:border-[rgb(250_247_245/0.38)] rounded-full";

export function CustomerHeader() {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    function handleScroll() {
      setScrolled(window.scrollY > 24);
    }
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const builderActive = isNavItemActive(pathname, CUSTOMER_BUILDER_CTA.href);

  return (
    <header
      className={cn(
        "sticky top-0 z-40 w-full border-b transition-[background-color,box-shadow,border-color] duration-200",
        scrolled
          ? "border-[#d8d4d0] bg-[rgb(250_247_245/0.94)] shadow-[var(--shadow-nav)] backdrop-blur-md dark:border-[rgb(250_247_245/0.16)] dark:bg-[rgb(11_11_11/0.94)]"
          : "border-[#e7e3e0] bg-[#faf7f5]/95 backdrop-blur-sm dark:border-[rgb(250_247_245/0.1)] dark:bg-[#0b0b0b]/95",
      )}
    >
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-2 px-3 sm:px-6 min-[1100px]:h-[72px] min-[1280px]:px-8">
        {/* Left Zone: Accessible Drawer Trigger (<1100px covering Mobile + Tablet) & Brand Wordmark */}
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
          <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
            <SheetTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className={cn(
                  "min-h-11 min-w-11 shrink-0 rounded-full border border-[#d8d4d0] bg-white/85 text-[#0b0b0b] hover:bg-[#e7e3e0] hover:text-[#0b0b0b] dark:border-[rgb(250_247_245/0.2)] dark:bg-[rgb(250_247_245/0.07)] dark:text-[#faf7f5] dark:hover:bg-[rgb(250_247_245/0.16)] dark:hover:text-[#faf7f5] min-[1100px]:hidden",
                )}
                aria-label="Open navigation menu"
                aria-expanded={drawerOpen}
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </Button>
            </SheetTrigger>
            <SheetContent
              side="left"
              className="flex flex-col overflow-y-auto overscroll-contain border-border bg-surface text-foreground"
            >
              <SheetHeader className="border-b border-border pb-4 text-left">
                <SheetTitle className="flex items-center gap-2">
                  <Image
                    src="/brand/buildmyrig-mark-color.svg"
                    alt=""
                    width={28}
                    height={28}
                    unoptimized
                    aria-hidden="true"
                    className="h-7 w-7 shrink-0"
                  />
                  <span>BuildMyRig Menu</span>
                </SheetTitle>
                <SheetDescription>
                  Explore verified local computer shops, browse compatible hardware, and build your
                  custom PC.
                </SheetDescription>
              </SheetHeader>

              {/* Featured Build Now Drawer CTA */}
              <div className="pt-1">
                <Link
                  href={CUSTOMER_BUILDER_CTA.href}
                  onClick={() => setDrawerOpen(false)}
                  className={cn(
                    "nk-cut nk-cut-sm flex min-h-12 w-full items-center justify-between gap-2 px-4 py-3 text-sm font-semibold transition-colors",
                    builderActive
                      ? "bg-[#ff6a3d] text-[#0b0b0b]"
                      : "bg-[#ff6a3d] text-[#0b0b0b] hover:bg-[#ff825c]",
                  )}
                >
                  <span className="inline-flex items-center gap-2">
                    <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Build Now — PC Configurator</span>
                  </span>
                  <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </Link>
              </div>

              <nav aria-label="Tablet and mobile drawer navigation" className="flex flex-col gap-1">
                {CUSTOMER_DESKTOP_NAV_LINKS.map((item) => {
                  const Icon = item.icon;
                  const active = isNavItemActive(pathname, item.href, item.exact);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      onClick={() => setDrawerOpen(false)}
                      className={cn(
                        "flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                        active
                          ? "bg-foreground font-semibold text-background shadow-xs"
                          : "text-foreground hover:bg-surface-elevated",
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}

                <hr className="nk-rule my-2" />

                <Link
                  href="/search"
                  aria-current={isNavItemActive(pathname, "/search") ? "page" : undefined}
                  onClick={() => setDrawerOpen(false)}
                  className={cn(
                    "flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                    isNavItemActive(pathname, "/search")
                      ? "bg-foreground font-semibold text-background shadow-xs"
                      : "text-foreground hover:bg-surface-elevated",
                  )}
                >
                  <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Global Search</span>
                </Link>
                <Link
                  href="/notifications"
                  aria-current={isNavItemActive(pathname, "/notifications") ? "page" : undefined}
                  onClick={() => setDrawerOpen(false)}
                  className={cn(
                    "flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                    isNavItemActive(pathname, "/notifications")
                      ? "bg-foreground font-semibold text-background shadow-xs"
                      : "text-foreground hover:bg-surface-elevated",
                  )}
                >
                  <Bell className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Notifications</span>
                </Link>
                <Link
                  href="/account"
                  aria-current={isNavItemActive(pathname, "/account") ? "page" : undefined}
                  onClick={() => setDrawerOpen(false)}
                  className={cn(
                    "flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                    isNavItemActive(pathname, "/account")
                      ? "bg-foreground font-semibold text-background shadow-xs"
                      : "text-foreground hover:bg-surface-elevated",
                  )}
                >
                  <User className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Account</span>
                </Link>
                <Link
                  href="/shop/login"
                  onClick={() => setDrawerOpen(false)}
                  className="flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-surface-elevated hover:text-foreground"
                >
                  <Store className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Shop Owner Portal</span>
                </Link>
              </nav>
            </SheetContent>
          </Sheet>

          <BrandMark href="/" logoVariant="svg-adaptive" responsiveCompact />
        </div>

        {/* Center Zone: Floating Glass Pill Navbar (>=1100px) */}
        <nav
          aria-label="Primary customer navigation"
          className="hidden min-[1100px]:flex items-center gap-0.5 rounded-full border border-[#d8d4d0] bg-[#f1eeec]/90 p-1 backdrop-blur-md shadow-[var(--shadow-nav)] dark:border-[rgb(250_247_245/0.16)] dark:bg-[rgb(250_247_245/0.07)]"
        >
          {CUSTOMER_DESKTOP_NAV_LINKS.map((item) => {
            const active = isNavItemActive(pathname, item.href, item.exact);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center whitespace-nowrap rounded-full px-2.5 py-2 text-[13px] font-medium transition-colors duration-150 min-[1280px]:px-3.5 min-[1280px]:text-sm",
                  active
                    ? "bg-[#0b0b0b] font-semibold text-[#faf7f5] shadow-xs dark:bg-[#faf7f5] dark:text-[#0b0b0b]"
                    : "text-[#3c3c3c] hover:bg-black/[0.06] hover:text-[#0b0b0b] dark:text-[rgb(250_247_245/0.86)] dark:hover:bg-[rgb(250_247_245/0.1)] dark:hover:text-[#faf7f5]",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right Zone: Search, Notifications, Theme, Tablet/Desktop Build CTA & Account */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          <GlobalSearchBar
            targetPath="/search"
            storageKey="buildmyrig_recent_searches_customer"
            placeholder="Search shops, components, builds..."
            buttonClassName={GLASS_ICON_BTN}
            compactTrigger
          />
          <NotificationBell buttonClassName={GLASS_ICON_BTN} />
          <ThemeToggle buttonClassName={GLASS_ICON_BTN} />

          {/* Tablet (640-1099px) & Desktop (>=1100px) Primary Build Now CTA */}
          <Link
            href={CUSTOMER_BUILDER_CTA.href}
            aria-current={builderActive ? "page" : undefined}
            className={cn(
              "hidden sm:inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-xs font-semibold transition-[background-color,box-shadow] duration-150 min-[1280px]:px-4 min-[1280px]:text-sm",
              builderActive
                ? "bg-[#0b0b0b] text-[#faf7f5] shadow-xs dark:bg-[#faf7f5] dark:text-[#0b0b0b]"
                : "bg-[#bf3710] text-white shadow-xs hover:bg-[#a52d0c] dark:bg-[#ff6a3d] dark:text-[#0b0b0b] dark:shadow-[var(--shadow-brand-glow)] dark:hover:bg-[#ff825c]",
            )}
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Build Now</span>
          </Link>

          <Link
            href="/account"
            aria-label="Account"
            className={cn(
              "inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full border border-[#d8d4d0] bg-white/85 px-2.5 text-sm font-medium text-[#0b0b0b] transition-colors hover:bg-[#e7e3e0] dark:border-[rgb(250_247_245/0.22)] dark:bg-[rgb(250_247_245/0.07)] dark:text-[#faf7f5] dark:hover:bg-[rgb(250_247_245/0.16)] min-[1280px]:px-3.5",
              isNavItemActive(pathname, "/account") &&
                "border-[#bf3710] bg-[#fef3ef] text-[#bf3710] dark:border-[#ff6a3d] dark:bg-[rgb(255_106_61/0.18)] dark:text-[#faf7f5]",
            )}
          >
            <User className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden min-[1280px]:inline">Account</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
