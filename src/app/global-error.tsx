"use client";

import * as Sentry from "@sentry/nextjs";
import Link from "next/link";
import { useEffect } from "react";

export default function GlobalApplicationError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error, {
      tags: {
        digest: error.digest ?? "none",
      },
    });
    console.error(
      JSON.stringify({
        event: "NEXT_GLOBAL_ERROR",
        digest: error.digest ?? null,
        name: error.name,
      }),
    );
  }, [error]);

  return (
    <html lang="en">
      <body className="flex min-h-dvh items-center justify-center bg-slate-50 px-4 py-12 text-slate-900 antialiased dark:bg-slate-950 dark:text-slate-100">
        <main className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h1 className="text-xl font-bold">Application recovery needed</h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            BuildMyRig encountered an unexpected layout error. Retry loading the page or return
            home.
          </p>
          {error.digest ? (
            <p className="mt-2 font-mono text-xs text-slate-500">Reference: {error.digest}</p>
          ) : null}
          <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={reset}
              className="min-h-11 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
            >
              Try Again
            </button>
            <Link
              href="/"
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              Return Home
            </Link>
          </div>
        </main>
      </body>
    </html>
  );
}
