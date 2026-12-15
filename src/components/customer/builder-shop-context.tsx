"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Store,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { PublicShopDetailDto } from "@/services/public-shop.service";
import type { ShopInventoryRevalidationResult } from "@/services/shop-selection.service";

interface BuilderShopContextProps {
  selectedShop: PublicShopDetailDto | null;
  requestedShopSlug?: string | null;
  clearedReason?: "SHOP_UNAVAILABLE" | null;
  switchedFromSlug?: string | null;
  revalidation?: ShopInventoryRevalidationResult | null;
}

export function BuilderShopContext({
  selectedShop: initialShop,
  requestedShopSlug = null,
  clearedReason = null,
  switchedFromSlug = null,
  revalidation = null,
}: BuilderShopContextProps) {
  const router = useRouter();
  const [selectedShop, setSelectedShop] = useState<PublicShopDetailDto | null>(initialShop);
  const [clearing, setClearing] = useState(false);

  // Persist URL ?shop=<slug> into customer session cookie cleanly on arrival
  useEffect(() => {
    if (!initialShop || !requestedShopSlug) return;
    if (initialShop.slug !== requestedShopSlug) return;

    void fetch("/api/v1/shop-selection", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ shopSlug: initialShop.slug }),
    }).catch(() => undefined);
  }, [initialShop, requestedShopSlug]);

  async function handleClearShop() {
    setClearing(true);
    try {
      await fetch("/api/v1/shop-selection", { method: "DELETE" });
      setSelectedShop(null);
      router.replace("/builder");
      router.refresh();
    } finally {
      setClearing(false);
    }
  }

  return (
    <div className="space-y-4">
      {clearedReason === "SHOP_UNAVAILABLE" ? (
        <Alert variant="warning">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>Requested Shop Unavailable</AlertTitle>
          <AlertDescription className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-center sm:justify-between">
            <span>
              The shop you requested is pending approval, paused, suspended, or no longer active on
              BuildMyRig.
            </span>
            <Button size="sm" asChild className="shrink-0">
              <Link href="/shops">Browse Approved Shops</Link>
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      {switchedFromSlug && selectedShop ? (
        <Alert variant="info">
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>Shop Changed to {selectedShop.name}</AlertTitle>
          <AlertDescription>
            Component availability has been revalidated against{" "}
            <strong className="font-semibold">{selectedShop.name}</strong>
            {revalidation && revalidation.droppedComponents.length > 0
              ? ` (${revalidation.droppedComponents.length} item(s) unavailable at this shop were removed cleanly).`
              : "."}
          </AlertDescription>
        </Alert>
      ) : null}

      {revalidation && revalidation.droppedComponents.length > 0 ? (
        <Alert variant="warning">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>Components Removed During Shop Revalidation</AlertTitle>
          <AlertDescription>
            The following items from your previous selection are not currently available at{" "}
            {selectedShop?.name ?? "this shop"} and were not carried over:
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs">
              {revalidation.droppedComponents.map((item) => (
                <li key={item.componentId}>
                  {item.brand} {item.modelName} ({item.skuCode})
                </li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      ) : null}

      {selectedShop ? (
        <Card className="rounded-2xl border-primary/40 bg-surface shadow-xs">
          <CardHeader className="space-y-3">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-3">
                {selectedShop.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={selectedShop.logoUrl}
                    alt={`${selectedShop.name} logo`}
                    className="h-12 w-12 shrink-0 rounded-xl border border-border object-cover"
                  />
                ) : (
                  <div
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-primary bg-primary font-display text-base font-bold text-on-primary"
                    aria-hidden="true"
                  >
                    {selectedShop.name.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="success">
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      <span>Active Build Shop</span>
                    </Badge>
                    <Badge variant="neutral">
                      <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                      <span>Verified</span>
                    </Badge>
                  </div>
                  <CardTitle className="truncate text-lg sm:text-xl">{selectedShop.name}</CardTitle>
                  <CardDescription className="flex items-center gap-1 text-xs">
                    <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {selectedShop.city}, {selectedShop.state}
                    </span>
                    {selectedShop.availablePartsCount > 0 ? (
                      <span>&middot; {selectedShop.availablePartsCount} available components</span>
                    ) : null}
                  </CardDescription>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" asChild className="min-h-11">
                  <Link href={`/shops/${selectedShop.slug}`}>View Profile</Link>
                </Button>
                <Button variant="outline" size="sm" asChild className="min-h-11">
                  <Link href="/shops">
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Change Shop</span>
                  </Link>
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  loading={clearing}
                  onClick={() => void handleClearShop()}
                  className="min-h-11 text-muted-foreground"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Clear</span>
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-0 text-xs text-muted-foreground">
            All component availability checks on this workspace are scoped exclusively to{" "}
            <strong className="font-medium text-foreground">{selectedShop.name}</strong>.{" "}
            <Link
              href={`/components?shop=${selectedShop.slug}`}
              className="rounded-xs font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Browse stocked parts at {selectedShop.name}
            </Link>
          </CardContent>
        </Card>
      ) : (
        <Card className="border-dashed">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Store className="h-5 w-5 text-primary" aria-hidden="true" />
                <CardTitle className="text-base">
                  Select an Approved Shop Before Building an Enquiry (Optional)
                </CardTitle>
              </div>
              <Button variant="outline" size="sm" asChild className="min-h-10 shrink-0">
                <Link href="/shops">
                  <span>Discover Approved Shops</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>
            <CardDescription>
              Configure your complete PC &amp; export a branded PDF right away using the Master
              Catalogue, or pick an approved local shop whenever ready for store stock and WhatsApp
              submission.
            </CardDescription>
          </CardHeader>
        </Card>
      )}
    </div>
  );
}
