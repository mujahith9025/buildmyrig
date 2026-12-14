"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, MessageSquare } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";

interface SelectShopActionProps {
  shopSlug: string;
  shopName: string;
  whatsappLink: string;
  isCurrentlySelected: boolean;
}

export function SelectShopAction({
  shopSlug,
  shopName,
  whatsappLink,
  isCurrentlySelected,
}: SelectShopActionProps) {
  const router = useRouter();
  const [selecting, setSelecting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSelect() {
    setSelecting(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/v1/shop-selection", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shopSlug }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error?.message ?? "Unable to select this shop right now.");
        return;
      }
      router.push(`/builder?shop=${shopSlug}`);
      router.refresh();
    } catch {
      setErrorMsg("Network error while locking selected shop.");
    } finally {
      setSelecting(false);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2.5">
        <Button variant="accent" asChild className="min-h-11">
          <a href={whatsappLink} target="_blank" rel="noopener noreferrer">
            <MessageSquare className="h-4 w-4" aria-hidden="true" />
            <span>Chat on WhatsApp</span>
          </a>
        </Button>

        {isCurrentlySelected ? (
          <>
            <Button asChild className="min-h-11">
              <Link href={`/builder?shop=${shopSlug}`}>
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>Selected · Open Builder</span>
              </Link>
            </Button>
            <Button variant="outline" asChild className="min-h-11">
              <Link href="/shops">Switch Shop</Link>
            </Button>
          </>
        ) : (
          <Button
            type="button"
            loading={selecting}
            onClick={() => void handleSelect()}
            aria-label={`Select ${shopName} for PC build`}
            className="min-h-11"
          >
            <span>Select This Shop</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        )}
      </div>
      {errorMsg ? (
        <p role="alert" className="text-xs font-medium text-error-fg">
          {errorMsg}
        </p>
      ) : null}

      {/* Sticky mobile bottom CTA bar positioned cleanly above MobileBuildDock */}
      <div className="fixed inset-x-3 bottom-[98px] z-30 rounded-2xl border border-border bg-surface/95 px-4 py-2.5 shadow-lg backdrop-blur-md sm:bottom-4 md:hidden">
        <div className="mx-auto flex max-w-lg items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-foreground">{shopName}</p>
            <p className="text-[11px] text-muted-foreground">
              {isCurrentlySelected ? "Currently selected shop" : "Approved partner storefront"}
            </p>
          </div>
          {isCurrentlySelected ? (
            <Button size="sm" asChild className="min-h-11 shrink-0">
              <Link href={`/builder?shop=${shopSlug}`}>Go to Builder</Link>
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              loading={selecting}
              onClick={() => void handleSelect()}
              className="min-h-11 shrink-0"
            >
              Select Shop
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
