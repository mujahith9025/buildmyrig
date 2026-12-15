"use client";

import Link from "next/link";
import { ArrowRight, CheckCircle2, Plus, Store } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { PublicComponentShopAvailability } from "@/services/catalogue.service";

interface SelectComponentButtonProps {
  componentId: string;
  componentName: string;
  activeShopSlug: string | null;
  shopAvailability?: PublicComponentShopAvailability | null;
  fullWidth?: boolean;
}

function getUnavailableLabel(status: PublicComponentShopAvailability["status"]): string {
  switch (status) {
    case "DISCONTINUED":
      return "Discontinued";
    case "OUT_OF_STOCK":
      return "Out of Stock at Shop";
    case "TEMPORARILY_UNAVAILABLE":
      return "Temporarily Unavailable";
    case "NOT_STOCKED":
      return "Not Stocked at Shop";
    default:
      return "Unavailable";
  }
}

export function SelectComponentButton({
  componentId,
  componentName,
  activeShopSlug,
  shopAvailability,
  fullWidth = false,
}: SelectComponentButtonProps) {
  const [submitting, setSubmitting] = useState(false);
  const [added, setAdded] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!activeShopSlug) {
    return (
      <Button
        variant="outline"
        size="sm"
        asChild
        className={fullWidth ? "min-h-11 w-full" : "min-h-11 min-w-[136px] flex-1"}
      >
        <Link href="/shops">
          <Store className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Select Shop First</span>
        </Link>
      </Button>
    );
  }

  if (shopAvailability && !shopAvailability.selectable) {
    return (
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled
        aria-disabled="true"
        className={fullWidth ? "min-h-11 w-full" : "min-h-11 min-w-[136px] flex-1"}
      >
        {getUnavailableLabel(shopAvailability.status)}
      </Button>
    );
  }

  async function handleSelect() {
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/v1/components/select-validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ componentId, shopSlug: activeShopSlug }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error?.message ?? "Unable to validate component availability.");
        return;
      }
      setAdded(true);
    } catch {
      setErrorMsg("Network error while adding component.");
    } finally {
      setSubmitting(false);
    }
  }

  if (added) {
    return (
      <Button
        size="sm"
        variant="secondary"
        asChild
        className={fullWidth ? "min-h-11 w-full" : "min-h-11 min-w-[136px] flex-1"}
      >
        <Link href={`/builder?shop=${activeShopSlug}`}>
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          <span>Added · Builder</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </Button>
    );
  }

  return (
    <div className={fullWidth ? "w-full space-y-1.5" : "min-w-[136px] flex-1 space-y-1.5"}>
      <Button
        type="button"
        size="sm"
        loading={submitting}
        onClick={() => void handleSelect()}
        aria-label={`Add ${componentName} to build`}
        className="min-h-11 w-full"
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        <span>Add to Build</span>
      </Button>
      {errorMsg ? (
        <p role="alert" className="text-[11px] font-medium text-error-fg">
          {errorMsg}
        </p>
      ) : null}
    </div>
  );
}
