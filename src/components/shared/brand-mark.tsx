import Link from "next/link";
import { cn } from "@/lib/utils";

interface BrandMarkProps {
  href?: string;
  subtitle?: string;
  className?: string;
}

export function BrandMark({ href = "/", subtitle, className }: BrandMarkProps) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex min-h-11 items-center gap-2.5 rounded-lg px-1.5 py-1 text-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-ring",
        className,
      )}
    >
      <span
        className="grid h-8 w-8 shrink-0 grid-cols-2 gap-0.5 rounded-lg bg-slate-900 p-1.5 dark:bg-slate-800"
        aria-hidden="true"
      >
        <span className="rounded-[2px] bg-blue-500" />
        <span className="rounded-[2px] bg-teal-400" />
        <span className="rounded-[2px] bg-teal-400" />
        <span className="rounded-[2px] bg-blue-600" />
      </span>
      <span className="flex flex-col leading-none">
        <span className="font-display text-base font-bold tracking-tight sm:text-lg">
          BuildMyRig
        </span>
        {subtitle ? (
          <span className="mt-0.5 text-[11px] font-medium text-muted-foreground">{subtitle}</span>
        ) : null}
      </span>
    </Link>
  );
}
