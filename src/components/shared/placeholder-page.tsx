import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/shared/status-badge";

interface PlaceholderPageProps {
  title: string;
  description: string;
  roleScope: "Customer" | "Shop Owner" | "Super Admin" | "Authentication";
  plannedPhase?: string;
  primaryAction?: { label: string; href: string };
  secondaryAction?: { label: string; href: string };
  highlights?: readonly string[];
}

export function PlaceholderPage({
  title,
  description,
  roleScope,
  plannedPhase = "Upcoming Implementation Phase",
  primaryAction,
  secondaryAction,
  highlights = [],
}: PlaceholderPageProps) {
  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status="FOUNDATION" />
            <span className="text-xs font-medium text-muted-foreground">{roleScope} Route</span>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {title}
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            {description}
          </p>
        </div>
        {primaryAction || secondaryAction ? (
          <div className="flex flex-wrap items-center gap-2.5">
            {primaryAction ? (
              <Button asChild>
                <Link href={primaryAction.href}>
                  {primaryAction.label}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            ) : null}
            {secondaryAction ? (
              <Button variant="outline" asChild>
                <Link href={secondaryAction.href}>{secondaryAction.label}</Link>
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      <Alert variant="info">
        <AlertTitle>Foundation Shell Active</AlertTitle>
        <AlertDescription>
          This route shell establishes the approved Phase 06 design tokens, Phase 07 responsive
          navigation, and role boundary layout. Full feature workflows are scheduled in{" "}
          {plannedPhase}.
        </AlertDescription>
      </Alert>

      {highlights.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Planned Module Capabilities</CardTitle>
            <CardDescription>
              Aligned with approved Phase 02 requirements and Phase 03–05 architecture.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {highlights.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2.5 rounded-lg border border-border bg-surface-elevated px-3.5 py-2.5 text-sm text-secondary-foreground"
                >
                  <span
                    className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}
    </section>
  );
}
