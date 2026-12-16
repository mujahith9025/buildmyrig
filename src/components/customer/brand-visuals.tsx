"use client";

import Image from "next/image";
import { Check } from "lucide-react";
import { getBrandVisualProfile } from "@/lib/catalogue/brand-registry";
import { cn } from "@/lib/utils";

/**
 * Custom vector artwork representing each hardware brand's visual identity.
 * Ensures every single component brand has an immediate visual mark without relying
 * on broken external CDN hotlinks.
 */
export function BrandEmblemSvg({ brand, className }: { brand: string; className?: string }) {
  const profile = getBrandVisualProfile(brand);
  const key = profile.key;

  if (key === "amd") {
    return (
      <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
        <rect
          x="4"
          y="4"
          width="40"
          height="40"
          rx="10"
          fill="#181012"
          stroke={profile.accentHex}
          strokeWidth="2"
        />
        <path d="M13 13h22v22l-7-7v-8h-8l-7-7Zm7 15v7h7l-7-7Z" fill={profile.accentHex} />
      </svg>
    );
  }

  if (key === "intel") {
    return (
      <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
        <rect
          x="4"
          y="4"
          width="40"
          height="40"
          rx="10"
          fill="#0A1929"
          stroke={profile.accentHex}
          strokeWidth="2"
        />
        <rect
          x="14"
          y="14"
          width="20"
          height="20"
          rx="4"
          fill="none"
          stroke="#38BDF8"
          strokeWidth="2"
        />
        <circle cx="24" cy="24" r="4.5" fill={profile.accentHex} />
        <path
          d="M24 9v5M24 34v5M9 24h5M34 24h5"
          stroke="#38BDF8"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (key === "nvidia") {
    return (
      <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
        <rect
          x="4"
          y="4"
          width="40"
          height="40"
          rx="10"
          fill="#0F1B08"
          stroke={profile.accentHex}
          strokeWidth="2"
        />
        <path
          d="M11 24c4.5-6.5 11.5-9.5 19-8.5 3.8.5 6.8 2.3 8 4.8-3.8-1.4-8.2-1.2-11.8.8-2.6 1.5-4.3 4.2-4.2 7.2.1 2.7 1.8 5 4.4 5.9 2.3.8 5.2.3 7.6-1.4-2.5 3.6-7 5.5-11.8 4.7C16.5 36.5 12.2 31.2 11 24Z"
          fill={profile.accentHex}
        />
      </svg>
    );
  }

  if (key === "asus" || key === "msi" || key === "gigabyte" || key === "asrock") {
    return (
      <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
        <polygon
          points="24,5 41,14 41,34 24,43 7,34 7,14"
          fill="#12141A"
          stroke={profile.accentHex}
          strokeWidth="2"
        />
        <polygon
          points="24,11 35,17 35,31 24,37 13,31 13,17"
          fill={profile.accentHex}
          fillOpacity="0.18"
        />
        <text
          x="24"
          y="27"
          textAnchor="middle"
          fill="#FAF7F5"
          fontSize="10.5"
          fontWeight="800"
          fontFamily="ui-sans-serif, system-ui, sans-serif"
          letterSpacing="0.5"
        >
          {profile.monogram.slice(0, 4)}
        </text>
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <rect
        x="4"
        y="4"
        width="40"
        height="40"
        rx="11"
        fill="#141418"
        stroke={profile.accentHex}
        strokeWidth="2"
      />
      <circle cx="24" cy="24" r="14" fill={profile.accentHex} fillOpacity="0.16" />
      <text
        x="24"
        y="27.5"
        textAnchor="middle"
        fill="#FAF7F5"
        fontSize={profile.monogram.length >= 4 ? "9.5" : "11.5"}
        fontWeight="800"
        fontFamily="ui-sans-serif, system-ui, sans-serif"
        letterSpacing="0.4"
      >
        {profile.monogram.slice(0, 4)}
      </text>
    </svg>
  );
}

/**
 * Hardware-category visual silhouette rendered cleanly inside component thumbnails
 * when dedicated product studio photos are not yet uploaded to storage.
 */
export function CategoryHardwareIllustration({
  categorySlug,
  accentHex,
  className,
}: {
  categorySlug: string;
  accentHex: string;
  className?: string;
}) {
  switch (categorySlug) {
    case "processor":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect
            x="16"
            y="16"
            width="32"
            height="32"
            rx="4"
            fill="#1E2028"
            stroke={accentHex}
            strokeWidth="2"
          />
          <rect
            x="23"
            y="23"
            width="18"
            height="18"
            rx="2"
            fill={accentHex}
            fillOpacity="0.28"
            stroke="#FAF7F5"
            strokeOpacity="0.5"
          />
          <path
            d="M22 10v6M32 10v6M42 10v6M22 48v6M32 48v6M42 48v6M10 22h6M10 32h6M10 42h6M48 22h6M48 32h6M48 42h6"
            stroke={accentHex}
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );
    case "motherboard":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect
            x="12"
            y="10"
            width="40"
            height="44"
            rx="4"
            fill="#191B22"
            stroke={accentHex}
            strokeWidth="2"
          />
          <rect
            x="20"
            y="16"
            width="16"
            height="16"
            rx="2"
            fill={accentHex}
            fillOpacity="0.25"
            stroke="#FAF7F5"
            strokeOpacity="0.6"
          />
          <path d="M41 15v18M45 15v18" stroke={accentHex} strokeWidth="2.5" strokeLinecap="round" />
          <path
            d="M18 40h28M18 46h20"
            stroke="#FAF7F5"
            strokeOpacity="0.65"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </svg>
      );
    case "ram":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect
            x="14"
            y="18"
            width="36"
            height="10"
            rx="2"
            fill="#1D1F27"
            stroke={accentHex}
            strokeWidth="2"
          />
          <rect
            x="14"
            y="34"
            width="36"
            height="10"
            rx="2"
            fill="#1D1F27"
            stroke={accentHex}
            strokeWidth="2"
          />
          <path
            d="M18 28v3M24 28v3M30 28v3M36 28v3M42 28v3M18 44v3M24 44v3M30 44v3M36 44v3M42 44v3"
            stroke="#F59E0B"
            strokeWidth="2"
          />
        </svg>
      );
    case "gpu":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect
            x="8"
            y="20"
            width="48"
            height="24"
            rx="4"
            fill="#191B22"
            stroke={accentHex}
            strokeWidth="2"
          />
          <circle
            cx="22"
            cy="32"
            r="7"
            fill={accentHex}
            fillOpacity="0.22"
            stroke="#FAF7F5"
            strokeOpacity="0.7"
            strokeWidth="1.8"
          />
          <circle
            cx="42"
            cy="32"
            r="7"
            fill={accentHex}
            fillOpacity="0.22"
            stroke="#FAF7F5"
            strokeOpacity="0.7"
            strokeWidth="1.8"
          />
          <path d="M14 44v4M26 44v4" stroke="#F59E0B" strokeWidth="2" />
        </svg>
      );
    case "psu":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect
            x="12"
            y="16"
            width="40"
            height="32"
            rx="4"
            fill="#181A20"
            stroke={accentHex}
            strokeWidth="2"
          />
          <circle
            cx="28"
            cy="32"
            r="10"
            fill={accentHex}
            fillOpacity="0.2"
            stroke={accentHex}
            strokeWidth="2"
          />
          <path d="M29 26l-4 7h4l-1 5 4-7h-4l1-5Z" fill="#FAF7F5" />
          <rect x="42" y="22" width="6" height="20" rx="1" fill={accentHex} fillOpacity="0.4" />
        </svg>
      );
    case "cabinet":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect
            x="16"
            y="10"
            width="32"
            height="44"
            rx="4"
            fill="#16181F"
            stroke={accentHex}
            strokeWidth="2"
          />
          <rect
            x="21"
            y="16"
            width="22"
            height="28"
            rx="2"
            fill={accentHex}
            fillOpacity="0.14"
            stroke="#FAF7F5"
            strokeOpacity="0.5"
          />
          <circle cx="32" cy="24" r="4" fill={accentHex} fillOpacity="0.65" />
          <circle cx="32" cy="36" r="4" fill={accentHex} fillOpacity="0.45" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect
            x="12"
            y="14"
            width="40"
            height="36"
            rx="6"
            fill="#191B22"
            stroke={accentHex}
            strokeWidth="2"
          />
          <circle
            cx="32"
            cy="32"
            r="10"
            fill={accentHex}
            fillOpacity="0.22"
            stroke={accentHex}
            strokeWidth="2"
          />
          <circle cx="32" cy="32" r="3" fill="#FAF7F5" />
        </svg>
      );
  }
}

export function BrandSquareCard({
  brand,
  totalCount,
  compatibleCount,
  stockedCount,
  selected,
  onClick,
  className,
}: {
  brand: string;
  totalCount: number;
  compatibleCount: number;
  stockedCount: number;
  selected: boolean;
  onClick: () => void;
  className?: string;
}) {
  const profile = getBrandVisualProfile(brand);

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        "group relative flex aspect-square flex-col items-center justify-between overflow-hidden rounded-2xl border p-3 text-center transition-[transform,border-color,background-color,box-shadow] duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember-bright motion-reduce:transition-none",
        selected
          ? "border-ember-bright bg-obsidian-surface text-frost shadow-[0_0_0_1px_#ff6a3d,0_12px_28px_-12px_rgba(255,106,61,0.55)]"
          : "border-white/12 bg-obsidian-panel/90 text-frost hover:-translate-y-0.5 hover:border-ember-bright/60 hover:bg-obsidian-surface motion-reduce:hover:translate-y-0",
        className,
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-8 h-20 w-20 rounded-full opacity-25 blur-xl transition-opacity group-hover:opacity-45"
        style={{ backgroundColor: profile.accentHex }}
      />

      <div className="relative z-10 flex w-full items-center justify-between">
        <span
          className="inline-block h-2 w-2 rounded-full"
          style={{ backgroundColor: profile.accentHex }}
          aria-hidden="true"
        />
        {selected ? (
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-ember text-white">
            <Check className="h-3 w-3" aria-hidden="true" />
          </span>
        ) : (
          <span className="font-mono text-[10px] text-frost-subtle tabular-nums">
            {compatibleCount}/{totalCount}
          </span>
        )}
      </div>

      <BrandEmblemSvg brand={brand} className="relative z-10 h-12 w-12 shrink-0 sm:h-14 sm:w-14" />

      <div className="relative z-10 w-full space-y-0.5">
        <p className="truncate font-display text-xs font-semibold text-frost sm:text-sm">
          {profile.displayName}
        </p>
        <p className="truncate text-[10px] text-frost-subtle">
          {stockedCount > 0 ? `${stockedCount} in shop stock` : `${compatibleCount} compatible`}
        </p>
      </div>
    </button>
  );
}

export function ComponentVisualMedia({
  brand,
  categorySlug,
  modelName,
  primaryImageUrl,
  size = "md",
}: {
  brand: string;
  categorySlug: string;
  modelName: string;
  primaryImageUrl: string | null | undefined;
  size?: "sm" | "md" | "lg";
}) {
  const profile = getBrandVisualProfile(brand);
  const boxClass =
    size === "sm"
      ? "h-12 w-12 rounded-xl"
      : size === "lg"
        ? "h-20 w-20 rounded-2xl"
        : "h-16 w-16 rounded-xl";

  const cleanImageUrl = primaryImageUrl?.trim();
  if (cleanImageUrl) {
    return (
      <div
        className={cn(
          "relative shrink-0 overflow-hidden border border-white/15 bg-obsidian-surface",
          boxClass,
        )}
      >
        <Image
          src={cleanImageUrl}
          alt={`${brand} ${modelName}`}
          fill
          unoptimized
          className="object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        "relative flex shrink-0 items-center justify-center overflow-hidden border border-white/15 bg-obsidian",
        boxClass,
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          background: `radial-gradient(circle at 75% 25%, ${profile.accentHex}, transparent 70%)`,
        }}
      />
      <CategoryHardwareIllustration
        categorySlug={categorySlug}
        accentHex={profile.accentHex}
        className="relative z-10 h-4/5 w-4/5 opacity-90"
      />
      <span
        className="absolute bottom-1 right-1 z-20 rounded px-1 py-0.5 font-mono text-[8px] font-bold text-white shadow-xs"
        style={{ backgroundColor: profile.accentHex }}
      >
        {profile.monogram.slice(0, 4)}
      </span>
    </div>
  );
}
