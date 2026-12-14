import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { BrandMark } from "@/components/shared/brand-mark";

interface FooterLinkItem {
  href: string;
  label: string;
}

const EXPLORE_LINKS: readonly FooterLinkItem[] = [
  { href: "/shops", label: "Approved Shops" },
  { href: "/builder", label: "PC Builder" },
  { href: "/components", label: "Component Catalogue" },
  { href: "/visualizer", label: "3D Build Visualizer" },
  { href: "/compare", label: "Compare Hardware" },
  { href: "/search", label: "Global Search" },
];

const ACCOUNT_SHOP_LINKS: readonly FooterLinkItem[] = [
  { href: "/my-builds", label: "My Saved Builds" },
  { href: "/my-enquiries", label: "My Enquiries" },
  { href: "/account", label: "Account Profile" },
  { href: "/shop/apply", label: "Apply as Partner Shop" },
  { href: "/shop/login", label: "Shop Owner Login" },
];

const LEGAL_LINKS: readonly FooterLinkItem[] = [
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms of Service" },
  { href: "/disclaimer", label: "Compatibility Notice" },
];

export function CustomerFooter() {
  return (
    <footer className="relative overflow-hidden border-t border-white/10 bg-obsidian pb-36 pt-14 text-frost min-[1100px]:pb-12">
      <div
        aria-hidden="true"
        className="nk-halftone-fade pointer-events-none absolute inset-y-0 right-0 w-72 opacity-40"
      />

      <div className="relative z-10 mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <BrandMark href="/" logoVariant="svg-dark" />
            <p className="max-w-sm text-sm leading-relaxed text-frost-muted">
              Mobile-first multi-vendor custom PC configuration platform. Select compatible
              components, check verified local shop availability, and coordinate directly on
              WhatsApp with private store quotations.
            </p>
            <div className="pt-1">
              <Link
                href="/builder"
                className="nk-cut nk-cut-sm inline-flex min-h-11 items-center gap-2 bg-ember px-5 text-sm font-semibold text-white transition-colors hover:bg-ember-hover motion-reduce:transition-none"
              >
                <span>Start a Custom Build</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <nav
            aria-label="Footer navigation"
            className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-7"
          >
            <div className="space-y-2">
              <h2 className="font-display text-sm font-semibold text-ember-soft">Platform</h2>
              <ul className="space-y-0.5 text-sm">
                {EXPLORE_LINKS.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className="inline-flex min-h-11 items-center text-frost-muted transition-colors hover:text-ember-soft motion-reduce:transition-none"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2">
              <h2 className="font-display text-sm font-semibold text-ember-soft">
                Accounts &amp; Shops
              </h2>
              <ul className="space-y-0.5 text-sm">
                {ACCOUNT_SHOP_LINKS.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className="inline-flex min-h-11 items-center text-frost-muted transition-colors hover:text-ember-soft motion-reduce:transition-none"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2">
              <h2 className="font-display text-sm font-semibold text-ember-soft">
                Legal &amp; Notices
              </h2>
              <ul className="space-y-0.5 text-sm">
                {LEGAL_LINKS.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className="inline-flex min-h-11 items-center text-frost-muted transition-colors hover:text-ember-soft motion-reduce:transition-none"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </nav>
        </div>

        <div className="mt-10 flex flex-col justify-between gap-3 border-t border-white/10 pt-6 text-xs text-frost-subtle sm:flex-row sm:items-center">
          <p>
            BuildMyRig Multi-Vendor Custom PC Platform &middot; Verified shop workflows with zero
            public pricing estimates.
          </p>
          <p>Mobile-First Architecture &middot; WCAG AA Accessible</p>
        </div>
      </div>
    </footer>
  );
}
