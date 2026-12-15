import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

interface BrandMarkProps {
  href?: string;
  subtitle?: string;
  className?: string;
  logoVariant?: "legacy" | "svg-dark" | "svg-light" | "svg-adaptive";
  responsiveCompact?: boolean;
}

export function BrandMark({
  href = "/",
  subtitle,
  className,
  logoVariant = "legacy",
  responsiveCompact = false,
}: BrandMarkProps) {
  if (logoVariant !== "legacy") {
    if (logoVariant === "svg-adaptive") {
      return (
        <Link
          href={href}
          className={cn(
            "inline-flex min-h-11 shrink-0 items-center rounded-lg px-1 py-1 transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-ring",
            className,
          )}
        >
          {responsiveCompact ? (
            <>
              <Image
                src="/brand/buildmyrig-mark-light.svg"
                alt="BuildMyRig"
                width={34}
                height={34}
                unoptimized
                className="h-8 w-8 shrink-0 dark:hidden min-[430px]:hidden"
              />
              <Image
                src="/brand/buildmyrig-mark-dark.svg"
                alt="BuildMyRig"
                width={34}
                height={34}
                unoptimized
                className="hidden h-8 w-8 shrink-0 dark:block dark:min-[430px]:hidden"
              />
              <Image
                src="/brand/buildmyrig-wordmark-light.svg"
                alt="BuildMyRig"
                width={157}
                height={32}
                unoptimized
                className="hidden h-8 w-auto shrink-0 min-[430px]:block dark:min-[430px]:hidden"
              />
              <Image
                src="/brand/buildmyrig-wordmark-dark.svg"
                alt="BuildMyRig"
                width={157}
                height={32}
                unoptimized
                className="hidden h-8 w-auto shrink-0 dark:min-[430px]:block"
              />
            </>
          ) : (
            <>
              <Image
                src="/brand/buildmyrig-wordmark-light.svg"
                alt="BuildMyRig"
                width={157}
                height={32}
                unoptimized
                className="block h-8 w-auto dark:hidden"
              />
              <Image
                src="/brand/buildmyrig-wordmark-dark.svg"
                alt="BuildMyRig"
                width={157}
                height={32}
                unoptimized
                className="hidden h-8 w-auto dark:block"
              />
            </>
          )}
        </Link>
      );
    }

    const isDark = logoVariant === "svg-dark";
    const markSrc = isDark ? "/brand/buildmyrig-mark-dark.svg" : "/brand/buildmyrig-mark-light.svg";
    const wordmarkSrc = isDark
      ? "/brand/buildmyrig-wordmark-dark.svg"
      : "/brand/buildmyrig-wordmark-light.svg";

    return (
      <Link
        href={href}
        className={cn(
          "inline-flex min-h-11 shrink-0 items-center rounded-lg px-1 py-1 transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-ring",
          className,
        )}
      >
        {responsiveCompact ? (
          <>
            <Image
              src={markSrc}
              alt="BuildMyRig"
              width={34}
              height={34}
              unoptimized
              className="h-8 w-8 shrink-0 min-[430px]:hidden"
            />
            <Image
              src={wordmarkSrc}
              alt="BuildMyRig"
              width={157}
              height={32}
              unoptimized
              className="hidden h-8 w-auto shrink-0 min-[430px]:block"
            />
          </>
        ) : (
          <Image
            src={wordmarkSrc}
            alt="BuildMyRig"
            width={157}
            height={32}
            unoptimized
            className="h-8 w-auto"
          />
        )}
      </Link>
    );
  }

  return (
    <Link
      href={href}
      className={cn(
        "inline-flex min-h-11 items-center gap-2.5 rounded-lg px-1.5 py-1 text-foreground transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-ring",
        className,
      )}
    >
      <Image
        src="/brand/buildmyrig-wordmark-light.svg"
        alt="BuildMyRig"
        width={157}
        height={32}
        unoptimized
        className="block h-7 w-auto shrink-0 dark:hidden"
      />
      <Image
        src="/brand/buildmyrig-wordmark-dark.svg"
        alt="BuildMyRig"
        width={157}
        height={32}
        unoptimized
        className="hidden h-7 w-auto shrink-0 dark:block"
      />
      {subtitle ? (
        <span className="hidden rounded-md border border-border bg-surface-elevated px-2 py-0.5 text-[11px] font-semibold tracking-wide text-muted-foreground sm:inline-block">
          {subtitle}
        </span>
      ) : null}
    </Link>
  );
}
