import Link from "next/link";
import { BrandMark } from "@/components/shared/brand-mark";

export function CustomerFooter() {
  return (
    <footer className="border-t border-border bg-surface pb-24 pt-8 md:pb-8">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-start">
          <div className="max-w-sm space-y-2">
            <BrandMark href="/" subtitle="Custom PC Configuration Platform" />
            <p className="text-sm leading-relaxed text-muted-foreground">
              Configure compatible custom PCs with verified local computer shops and coordinate
              directly via WhatsApp. Component pricing and final quotations are shared privately by
              your chosen shop.
            </p>
          </div>
          <nav
            aria-label="Footer navigation"
            className="grid grid-cols-2 gap-x-8 gap-y-1 text-sm sm:grid-cols-3"
          >
            <Link
              href="/shops"
              className="inline-flex min-h-11 items-center text-secondary-foreground hover:text-primary"
            >
              Browse Shops
            </Link>
            <Link
              href="/builder"
              className="inline-flex min-h-11 items-center text-secondary-foreground hover:text-primary"
            >
              PC Builder
            </Link>
            <Link
              href="/components"
              className="inline-flex min-h-11 items-center text-secondary-foreground hover:text-primary"
            >
              Hardware Catalogue
            </Link>
            <Link
              href="/search"
              className="inline-flex min-h-11 items-center text-secondary-foreground hover:text-primary"
            >
              Global Search
            </Link>
            <Link
              href="/shop/apply"
              className="inline-flex min-h-11 items-center text-secondary-foreground hover:text-primary"
            >
              Partner Shop Signup
            </Link>
            <Link
              href="/privacy"
              className="inline-flex min-h-11 items-center text-secondary-foreground hover:text-primary"
            >
              Privacy Policy
            </Link>
            <Link
              href="/terms"
              className="inline-flex min-h-11 items-center text-secondary-foreground hover:text-primary"
            >
              Terms of Service
            </Link>
            <Link
              href="/disclaimer"
              className="inline-flex min-h-11 items-center text-secondary-foreground hover:text-primary"
            >
              Compatibility Notice
            </Link>
          </nav>
        </div>
        <div className="border-t border-border pt-4 text-xs text-muted-foreground">
          BuildMyRig Multi-Vendor Custom PC Platform &middot; Transparent technical specifications
          with zero automated pricing or hidden markups.
        </div>
      </div>
    </footer>
  );
}
