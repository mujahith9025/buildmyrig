import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Hardware Compatibility Notice",
  description:
    "How BuildMyRig evaluates compatibility, power headroom, and unverified clearance attributes before purchase.",
};

export default function DisclaimerPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 py-4">
      <div className="space-y-2">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-warning-fg">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          <span>Technical Compatibility Advisory</span>
        </div>
        <h1 className="font-display text-3xl font-bold tracking-tight">
          Hardware Compatibility Notice
        </h1>
        <p className="text-sm text-muted-foreground">
          Understand how BuildMyRig verifies socket, memory, clearance, and power requirements and
          when manual technician confirmation is required.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Truthful Rule Outcomes &amp; Manual Review</CardTitle>
          <CardDescription>Compatible · Needs Review · Incompatible</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm leading-relaxed text-secondary-foreground">
          <p>
            BuildMyRig validates component combinations directly against structured catalogue
            attributes (CPU socket, chipset/BIOS notes, DDR generation, slot limits, GPU/cooler
            clearances, and PSU wattage headroom).
          </p>
          <p>
            When any required physical clearance, BIOS version support, or connector attribute is
            missing or ambiguous, the compatibility engine explicitly marks the relationship as
            &ldquo;Needs Review&rdquo; rather than assuming compatibility.
          </p>
          <p>
            Interactive 3D previews illustrate approximate reference layouts (or 2D schematic
            fallbacks) and should always be confirmed with your selected computer shop before final
            assembly.
          </p>
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-2">
        <Button variant="outline" asChild>
          <Link href="/builder">Inspect Builder</Link>
        </Button>
        <Button variant="ghost" asChild>
          <Link href="/">Return Home</Link>
        </Button>
      </div>
    </div>
  );
}
