"use client";

import { useEffect } from "react";
import { ErrorRecoveryView } from "@/components/shared/error-recovery-view";

export default function ShopPortalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(
      JSON.stringify({
        event: "SHOP_PORTAL_ERROR",
        digest: error.digest ?? null,
        name: error.name,
      }),
    );
  }, [error]);

  return (
    <ErrorRecoveryView
      title="Unable to load shop workspace view"
      description="A temporary error interrupted loading this shop screen. Your saved inventory and enquiry records remain safe."
      digest={error.digest}
      primaryHref="/shop/dashboard"
      primaryLabel="Shop Dashboard"
      secondaryHref="/shop/enquiries"
      secondaryLabel="Enquiry Inbox"
      onRetry={reset}
    />
  );
}
