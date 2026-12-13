"use client";

import Link from "next/link";
import { AlertTriangle, CheckCircle2, Cpu, Layers } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { PcAssembly3DPlan } from "@/lib/three/component-placement";

interface Pc2DFallbackProps {
  plan: PcAssembly3DPlan;
  fallbackReason: string;
  selectedComponentId: string | null;
  onSelectComponent: (componentId: string) => void;
}

/**
 * Accessible schematic 2D hardware arrangement & specification fallback displayed
 * automatically when WebGL is unavailable, disabled, or triggers context loss,
 * ensuring PC configuration & builder inspection remain 100% usable.
 */
export function Pc2DFallback({
  plan,
  fallbackReason,
  selectedComponentId,
  onSelectComponent,
}: Pc2DFallbackProps) {
  return (
    <div className="space-y-4">
      <Alert variant="warning">
        <AlertTriangle className="h-4 w-4" aria-hidden="true" />
        <AlertTitle>2D Schematic Fallback View Active</AlertTitle>
        <AlertDescription className="text-xs">
          {fallbackReason} You can still inspect every component&apos;s dimensions, cabinet
          clearances, shop stock status, and compatibility results cleanly below.
        </AlertDescription>
      </Alert>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Layers className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>
                  {plan.cabinet.brand} {plan.cabinet.modelName}
                </span>
              </CardTitle>
              <CardDescription className="text-xs">
                Enclosure: {plan.cabinet.outerMm.width} x {plan.cabinet.outerMm.height} x{" "}
                {plan.cabinet.outerMm.depth} mm &middot; Max GPU {plan.cabinet.maxGpuLengthMm} mm
                &middot; Max Cooler {plan.cabinet.maxCpuCoolerHeightMm} mm
              </CardDescription>
            </div>
            <Badge
              variant={
                plan.compatibilityOutcome === "COMPATIBLE"
                  ? "success"
                  : plan.compatibilityOutcome === "INCOMPATIBLE"
                    ? "error"
                    : "warning"
              }
            >
              {plan.compatibilityOutcome.replace(/_/g, " ")}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-2.5 text-xs">
          {plan.nodes.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-5 text-center text-muted-foreground">
              <p>No internal components selected yet.</p>
              <Button size="sm" asChild className="mt-3">
                <Link href="/builder">Open 2D PC Builder</Link>
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {plan.nodes.map((node) => {
                const selected = selectedComponentId === node.componentId;
                return (
                  <button
                    key={node.nodeId}
                    type="button"
                    onClick={() => onSelectComponent(node.componentId)}
                    className={`flex items-start justify-between gap-2 rounded-xl border p-3 text-left transition-colors ${
                      selected
                        ? "border-primary bg-info-bg/40"
                        : "border-border bg-surface-elevated hover:border-primary/40"
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="neutral">{node.categoryName}</Badge>
                        {node.clearanceStatus === "FITS" ? (
                          <CheckCircle2
                            className="h-3.5 w-3.5 text-success-fg"
                            aria-hidden="true"
                          />
                        ) : (
                          <AlertTriangle
                            className="h-3.5 w-3.5 text-warning-fg"
                            aria-hidden="true"
                          />
                        )}
                      </div>
                      <p className="truncate font-semibold text-foreground">
                        {node.brand} {node.modelName}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {node.dimensionsMm.width} x {node.dimensionsMm.height} x{" "}
                        {node.dimensionsMm.depth} mm
                      </p>
                    </div>
                    <Cpu className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
