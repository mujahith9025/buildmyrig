import Link from "next/link";
import { BrandMark } from "@/components/shared/brand-mark";
import { ThemeToggle } from "@/components/shared/theme-toggle";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh w-full flex-col overflow-x-clip bg-background">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-4 sm:px-6">
          <BrandMark href="/" subtitle="Account Access" />
          <ThemeToggle />
        </div>
      </header>
      <main
        id="main-content"
        className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-8 sm:px-6"
      >
        {children}
      </main>
      <footer className="border-t border-border bg-surface/60">
        <nav
          aria-label="Auth escape navigation"
          className="mx-auto flex max-w-4xl flex-wrap items-center justify-center gap-x-5 gap-y-1 px-4 py-3 text-xs text-muted-foreground sm:justify-between sm:px-6"
        >
          <Link
            href="/"
            className="inline-flex min-h-11 items-center font-medium text-foreground hover:text-primary hover:underline"
          >
            ← Back to Home
          </Link>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <Link
              href="/components"
              className="inline-flex min-h-11 items-center hover:text-foreground"
            >
              Browse Components
            </Link>
            <Link href="/shops" className="inline-flex min-h-11 items-center hover:text-foreground">
              Approved Shops
            </Link>
            <Link
              href="/builder"
              className="inline-flex min-h-11 items-center hover:text-foreground"
            >
              PC Builder
            </Link>
          </div>
        </nav>
      </footer>
    </div>
  );
}
