"use client";

import { Cpu } from "lucide-react";
import { useState } from "react";

interface GalleryImage {
  id: string;
  url: string | null;
  altText: string | null;
  displayOrder: number;
  isPrimary: boolean;
}

export function ComponentImageGallery({
  componentName,
  images,
  fallbackUrl,
}: {
  componentName: string;
  images: GalleryImage[];
  fallbackUrl: string | null;
}) {
  const validImages = images.filter((img) => Boolean(img.url?.trim()));
  const initialUrl = validImages[0]?.url ?? (fallbackUrl?.trim() || null);
  const [activeUrl, setActiveUrl] = useState<string | null>(initialUrl);
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});

  const activeImage = validImages.find((img) => img.url === activeUrl) ?? validImages[0] ?? null;
  const showImage = Boolean(activeUrl?.trim()) && !failedUrls[activeUrl!];

  return (
    <div className="space-y-3">
      <div className="flex aspect-square items-center justify-center overflow-hidden rounded-xl border border-border bg-surface-elevated p-5">
        {showImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={activeUrl!}
            alt={activeImage?.altText || componentName}
            onError={() =>
              setFailedUrls((prev) => ({
                ...prev,
                [activeUrl!]: true,
              }))
            }
            className="max-h-64 w-full object-contain"
          />
        ) : (
          <div className="flex flex-col items-center gap-2 text-muted-foreground">
            <Cpu className="h-16 w-16" aria-hidden="true" />
            <span className="text-xs">No product image uploaded</span>
          </div>
        )}
      </div>

      {validImages.length > 1 ? (
        <div
          className="flex gap-2 overflow-x-auto pb-1"
          role="list"
          aria-label="Component image gallery"
        >
          {validImages.map((img) => {
            const isSelected = img.url === activeUrl;
            return (
              <button
                key={img.id}
                type="button"
                onClick={() => setActiveUrl(img.url)}
                aria-label={img.altText || `View ${componentName} angle ${img.displayOrder + 1}`}
                aria-pressed={isSelected}
                className={`h-14 w-14 shrink-0 overflow-hidden rounded-lg border bg-surface p-1 transition-colors ${
                  isSelected
                    ? "border-primary ring-1 ring-primary"
                    : "border-border hover:border-primary"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={img.url!}
                  alt={img.altText || `${componentName} thumbnail`}
                  className="h-full w-full object-contain"
                />
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
