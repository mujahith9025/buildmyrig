"use client";

import Link from "next/link";
import { AlertTriangle, Home, RefreshCw, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface ErrorRecoveryViewProps {
  title?: string;
  description?: string;
  digest?: string;
  primaryHref?: string;
  primaryLabel?: string;
  secondaryHref?: string;
  secondaryLabel?: string;
  onRetry?: () => void;
}

export function ErrorRecoveryView({
  title = "Something went wrong loading this view",
  description = "A temporary error interrupted rendering. You can retry safely without losing previously saved data.",
  digest,
  primaryHref = "/",
  primaryLabel = "Return Home",
  secondaryHref = "/shops",
  secondaryLabel = "Browse Approved Shops",
  onRetry,
}: ErrorRecoveryViewProps) {
  return (
    <main
      id="main-content"
      className="mx-auto flex min-h-[65dvh] w-full max-w-lg items-center justify-center px-4 py-12"
    >
      <Card className="w-full">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-warning-bg text-warning-fg">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </div>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
          {digest ? (
            <p className="pt-1 font-mono text-xs text-muted-foreground">Reference: {digest}</p>
          ) : null}
        </CardHeader>
        <CardContent className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-center">
          {onRetry ? (
            <Button type="button" onClick={onRetry} className="min-h-11">
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Try Again</span>
            </Button>
          ) : null}
          <Button variant="outline" asChild className="min-h-11">
            <Link href={primaryHref}>
              <Home className="h-4 w-4" aria-hidden="true" />
              <span>{primaryLabel}</span>
            </Link>
          </Button>
          <Button variant="outline" asChild className="min-h-11">
            <Link href={secondaryHref}>
              <Store className="h-4 w-4" aria-hidden="true" />
              <span>{secondaryLabel}</span>
            </Link>
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}
