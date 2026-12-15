"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus } from "lucide-react";
import {
  CUSTOMER_BUILDER_CTA,
  CUSTOMER_MOBILE_DOCK_LEFT,
  CUSTOMER_MOBILE_DOCK_RIGHT,
  isNavItemActive,
} from "@/components/customer/customer-nav-items";
import { cn } from "@/lib/utils";

/**
 * Floating mobile bottom dock strictly visible below 640px (`sm:hidden`).
 * Features a 4+1 thumb-zone geometry with the overhanging glowing `+ BUILD NOW` CTA.
 */
export function CustomerMobileDock() {
  const pathname = usePathname();
  if (pathname === "/builder" || pathname.startsWith("/builder/")) {
    return null;
  }
  const builderActive = isNavItemActive(pathname, CUSTOMER_BUILDER_CTA.href);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] pt-3 sm:hidden">
      <div className="mx-auto max-w-md rounded-2xl bg-gradient-to-t from-[rgb(0_0_0/0.55)] to-transparent pt-2">
        <nav
          aria-label="Bottom customer navigation"
          className="pointer-events-auto relative grid grid-cols-5 items-end rounded-2xl border border-[rgb(250_247_245/0.16)] bg-[rgb(11_11_11/0.94)] px-1 py-1 text-[#faf7f5] shadow-[var(--shadow-nav)] backdrop-blur-md"
        >
          {CUSTOMER_MOBILE_DOCK_LEFT.map((item) => {
            const Icon = item.icon;
            const active = isNavItemActive(pathname, item.href, item.exact);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-12 min-w-11 touch-manipulation flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-[11px] font-medium transition-colors",
                  active
                    ? "bg-[rgb(250_247_245/0.12)] text-[#ff6a3d]"
                    : "text-[rgb(250_247_245/0.82)] hover:text-[#faf7f5]",
                )}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="max-w-full truncate leading-tight">{item.label}</span>
              </Link>
            );
          })}

          {/* Center Overhanging Primary `+ BUILD NOW` Action */}
          <Link
            href={CUSTOMER_BUILDER_CTA.href}
            aria-label="Build Now — Open PC Builder"
            aria-current={builderActive ? "page" : undefined}
            className="group flex min-h-12 min-w-11 touch-manipulation flex-col items-center justify-end pb-1 pt-0.5"
          >
            <span
              className={cn(
                "-mt-5 mb-0.5 flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#0b0b0b] transition-transform duration-150 group-active:scale-95",
                builderActive
                  ? "bg-[#faf7f5] text-[#0b0b0b] shadow-[0_0_0_2px_#ff6a3d]"
                  : "bg-[#ff6a3d] text-[#0b0b0b] shadow-[var(--shadow-brand-glow)] group-hover:bg-[#ff825c]",
              )}
            >
              <Plus className="h-6 w-6 stroke-[2.5]" aria-hidden="true" />
            </span>
            <span
              className={cn(
                "whitespace-nowrap text-[10px] font-bold tracking-wider uppercase leading-tight",
                builderActive ? "text-[#faf7f5]" : "text-[#ff6a3d]",
              )}
            >
              Build Now
            </span>
          </Link>

          {CUSTOMER_MOBILE_DOCK_RIGHT.map((item) => {
            const Icon = item.icon;
            const active = isNavItemActive(pathname, item.href, item.exact);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-12 min-w-11 touch-manipulation flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-[11px] font-medium transition-colors",
                  active
                    ? "bg-[rgb(250_247_245/0.12)] text-[#ff6a3d]"
                    : "text-[rgb(250_247_245/0.82)] hover:text-[#faf7f5]",
                )}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="max-w-full truncate leading-tight">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
