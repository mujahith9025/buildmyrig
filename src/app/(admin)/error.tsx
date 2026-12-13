"use client";

import { useEffect } from "react";
import { ErrorRecoveryView } from "@/components/shared/error-recovery-view";

export default function AdminPortalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(
      JSON.stringify({
        event: "ADMIN_PORTAL_ERROR",
        digest: error.digest ?? null,
        name: error.name,
      }),
    );
  }, [error]);

  return (
    <ErrorRecoveryView
      title="Unable to load Super Admin console view"
      description="A temporary error interrupted rendering this governance screen. No administrative action was partially saved."
      digest={error.digest}
      primaryHref="/admin/dashboard"
      primaryLabel="Admin Overview"
      secondaryHref="/admin/shops"
      secondaryLabel="Shop Approvals"
      onRetry={reset}
    />
  );
}
