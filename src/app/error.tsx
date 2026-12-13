"use client";

import { useEffect } from "react";
import { ErrorRecoveryView } from "@/components/shared/error-recovery-view";

export default function RootSegmentError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(
      JSON.stringify({
        event: "NEXT_SEGMENT_ERROR",
        digest: error.digest ?? null,
        name: error.name,
      }),
    );
  }, [error]);

  return <ErrorRecoveryView digest={error.digest} onRetry={reset} />;
}
