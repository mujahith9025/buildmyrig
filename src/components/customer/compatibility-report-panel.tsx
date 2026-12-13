"use client";

import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Cpu,
  FileWarning,
  Info,
  Plug,
  ShieldAlert,
  ShieldCheck,
  Zap,
} from "lucide-react";
import { useState } from "react";
import type {
  CompatibilityEngineReport,
  CompatibilityRuleFinding,
  PsuPowerRecommendation,
  RuleOutcome,
} from "@/lib/compatibility/types";
import type { PcBuildRow } from "@/types/database.types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface CompatibilityReportPanelProps {
  /** Live evaluation from interactive builder */
  evaluation?: CompatibilityEngineReport;
  /** Stored compatibility report from saved build detail */
  savedReport?: PcBuildRow["compatibility_report"];
  estimatedLoadWatts?: number;
  recommendedPsuWatts?: number;
}

function outcomeBadgeMeta(outcome: RuleOutcome) {
  switch (outcome) {
    case "COMPATIBLE":
      return { variant: "success" as const, label: "Compatible", icon: CheckCircle2 };
    case "INCOMPATIBLE":
      return { variant: "error" as const, label: "Incompatible", icon: ShieldAlert };
    case "NEEDS_REVIEW":
    default:
      return { variant: "warning" as const, label: "Needs Review", icon: FileWarning };
  }
}

function FindingCard({ finding }: { finding: CompatibilityRuleFinding }) {
  const badge = outcomeBadgeMeta(finding.status);
  const Icon = badge.icon;
  const techEntries = Object.entries(finding.technicalValues).filter(
    ([, v]) => v !== null && v !== undefined && String(v).trim() !== "",
  );

  return (
    <div
      data-testid={`compat-finding-${finding.ruleId}`}
      className="rounded-xl border border-border bg-surface-elevated p-3.5 text-xs"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-semibold text-foreground">{finding.ruleName}</span>
            <Badge variant="neutral" className="font-mono text-[10px]">
              {finding.categoryPair}
            </Badge>
          </div>
          {finding.componentsInvolved.length > 0 ? (
            <p className="text-[11px] text-muted-foreground">
              {finding.componentsInvolved.map((c) => c.label).join(" vs. ")}
            </p>
          ) : null}
        </div>
        <Badge variant={badge.variant} className="shrink-0">
          <Icon className="h-3 w-3" aria-hidden="true" />
          <span>{badge.label}</span>
        </Badge>
      </div>

      <p className="mt-2 leading-relaxed text-foreground">{finding.explanation}</p>

      {techEntries.length > 0 ? (
        <dl className="mt-2 flex flex-wrap gap-x-4 gap-y-1 rounded-lg bg-surface px-2.5 py-2 text-[11px]">
          {techEntries.map(([key, value]) => (
            <div key={key} className="flex items-center gap-1">
              <dt className="text-muted-foreground">{key}:</dt>
              <dd className="font-mono font-medium text-foreground">{String(value)}</dd>
            </div>
          ))}
        </dl>
      ) : null}

      {finding.missingInfo.length > 0 ? (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-warning">Missing specs:</span>
          {finding.missingInfo.map((info) => (
            <Badge key={info} variant="warning" className="text-[10px]">
              {info}
            </Badge>
          ))}
        </div>
      ) : null}

      {finding.suggestedAction ? (
        <p className="mt-2 rounded-lg border border-border/70 bg-surface px-2.5 py-1.5 text-[11px] text-muted-foreground">
          <strong className="text-foreground">Action:</strong> {finding.suggestedAction}
        </p>
      ) : null}
    </div>
  );
}

function PsuBreakdownCard({
  psuReport,
  fallbackEstimatedWatts,
  fallbackRecommendedWatts,
}: {
  psuReport?: PsuPowerRecommendation;
  fallbackEstimatedWatts: number;
  fallbackRecommendedWatts: number;
}) {
  const estimated = psuReport?.estimatedSystemLoadWatts ?? fallbackEstimatedWatts;
  const recommended = psuReport?.recommendedPsuWatts ?? fallbackRecommendedWatts;
  const statusMeta = psuReport ? outcomeBadgeMeta(psuReport.psuStatus) : null;

  return (
    <Card id="psu-power-calculator">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
              <Zap className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>PSU Power Calculator</span>
            </CardTitle>
            <CardDescription>
              Subsystem wattage budget with transient spike allowance and 25% efficiency headroom.
            </CardDescription>
          </div>
          {statusMeta ? <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge> : null}
        </div>
      </CardHeader>
      <CardContent className="space-y-4 text-xs">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-border bg-surface-elevated p-3.5">
            <p className="text-muted-foreground">Estimated System Peak Load</p>
            <p
              data-testid="psu-estimated-load"
              className="mt-1 font-mono text-2xl font-bold text-foreground tabular-nums"
            >
              {estimated} W
            </p>
          </div>
          <div className="rounded-xl border border-primary/30 bg-primary/5 p-3.5">
            <p className="text-muted-foreground">Recommended PSU Tier</p>
            <p
              data-testid="psu-recommended-tier"
              className="mt-1 font-mono text-2xl font-bold text-primary tabular-nums"
            >
              {recommended > 0 ? `${recommended} W+` : "0 W"}
            </p>
          </div>
        </div>

        {psuReport ? (
          <>
            <p className="leading-relaxed text-foreground">{psuReport.explanation}</p>

            {psuReport.suggestedAction ? (
              <Alert variant={psuReport.psuStatus === "INCOMPATIBLE" ? "error" : "warning"}>
                <AlertTitle>PSU Guidance</AlertTitle>
                <AlertDescription>{psuReport.suggestedAction}</AlertDescription>
              </Alert>
            ) : null}

            <div className="space-y-2">
              <p className="font-semibold text-foreground">Power Breakdown</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                <div className="rounded-lg border border-border bg-surface-elevated p-2.5">
                  <p className="text-[11px] text-muted-foreground">CPU Load</p>
                  <p className="font-mono font-semibold tabular-nums">
                    {psuReport.breakdown.cpuWatts} W
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-surface-elevated p-2.5">
                  <p className="text-[11px] text-muted-foreground">GPU Load</p>
                  <p className="font-mono font-semibold tabular-nums">
                    {psuReport.breakdown.gpuWatts} W
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-surface-elevated p-2.5">
                  <p className="text-[11px] text-muted-foreground">Mobo &amp; RAM</p>
                  <p className="font-mono font-semibold tabular-nums">
                    {psuReport.breakdown.motherboardMemoryWatts} W
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-surface-elevated p-2.5">
                  <p className="text-[11px] text-muted-foreground">Storage</p>
                  <p className="font-mono font-semibold tabular-nums">
                    {psuReport.breakdown.storageWatts} W
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-surface-elevated p-2.5">
                  <p className="text-[11px] text-muted-foreground">Cooling &amp; Fans</p>
                  <p className="font-mono font-semibold tabular-nums">
                    {psuReport.breakdown.coolingAndFansWatts} W
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-surface-elevated p-2.5">
                  <p className="text-[11px] text-muted-foreground">Expansion</p>
                  <p className="font-mono font-semibold tabular-nums">
                    {psuReport.breakdown.peripheralsExpansionWatts} W
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-surface-elevated p-2.5">
                  <p className="text-[11px] text-muted-foreground">Transient Spike</p>
                  <p className="font-mono font-semibold tabular-nums">
                    +{psuReport.breakdown.transientSpikeHeadroomWatts} W
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-surface-elevated p-2.5">
                  <p className="text-[11px] text-muted-foreground">Headroom Factor</p>
                  <p className="font-mono font-semibold tabular-nums">
                    {psuReport.breakdown.headroomMultiplier}x
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <p className="flex items-center gap-1.5 font-semibold text-foreground">
                <Plug className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>Estimated Power Connector Demand</span>
              </p>
              <div className="flex flex-wrap gap-2">
                <Badge variant="neutral" className="font-mono">
                  24-pin ATX: {psuReport.requiredConnectors.motherboard24Pin}
                </Badge>
                <Badge variant="neutral" className="font-mono">
                  CPU EPS 8-pin: {psuReport.requiredConnectors.cpuEps8Pin}
                </Badge>
                {psuReport.requiredConnectors.gpu16Pin > 0 ? (
                  <Badge variant="neutral" className="font-mono">
                    GPU 16-pin (12VHPWR): {psuReport.requiredConnectors.gpu16Pin}
                  </Badge>
                ) : null}
                {psuReport.requiredConnectors.gpu8Pin > 0 ? (
                  <Badge variant="neutral" className="font-mono">
                    GPU 8-pin PCIe: {psuReport.requiredConnectors.gpu8Pin}
                  </Badge>
                ) : null}
                <Badge variant="neutral" className="font-mono">
                  SATA Power: {psuReport.requiredConnectors.sataPower}
                </Badge>
              </div>
            </div>

            {psuReport.missingPowerData.length > 0 ? (
              <div className="rounded-lg border border-warning/30 bg-warning/5 p-3">
                <p className="font-semibold text-foreground">Power Metadata Gaps</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-4 text-muted-foreground">
                  {psuReport.missingPowerData.map((gap) => (
                    <li key={gap}>{gap}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            <p className="flex items-start gap-1.5 text-[11px] text-muted-foreground">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{psuReport.isEstimatedNotice}</span>
            </p>
          </>
        ) : (
          <p className="text-[11px] text-muted-foreground">
            Saved under an earlier format without subsystem wattage breakdown. Open in the PC
            Builder to run the live Phase 21 PSU calculator.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

export function CompatibilityReportPanel({
  evaluation,
  savedReport,
  estimatedLoadWatts = 0,
  recommendedPsuWatts = 0,
}: CompatibilityReportPanelProps) {
  const [showCompatibleDetails, setShowCompatibleDetails] = useState(false);

  const findings = evaluation?.findings ?? savedReport?.findings ?? [];
  const psuReport = evaluation?.psuReport ?? savedReport?.psuReport;
  const incompatible = findings.filter((f) => f.status === "INCOMPATIBLE");
  const needsReview = findings.filter((f) => f.status === "NEEDS_REVIEW");
  const compatible = findings.filter((f) => f.status === "COMPATIBLE");
  const engineVersion = evaluation?.engineVersion ?? savedReport?.engineVersion;
  const legacyErrors = savedReport?.errors ?? [];
  const legacyWarnings = savedReport?.warnings ?? [];

  const overallOutcome: RuleOutcome =
    evaluation?.overallOutcome ??
    savedReport?.overallOutcome ??
    (incompatible.length > 0 || legacyErrors.length > 0
      ? "INCOMPATIBLE"
      : needsReview.length > 0 || legacyWarnings.length > 0
        ? "NEEDS_REVIEW"
        : "COMPATIBLE");

  const overallMeta = outcomeBadgeMeta(overallOutcome);
  const OverallIcon = overallMeta.icon;

  return (
    <section
      id="compatibility-report"
      aria-labelledby="compatibility-report-heading"
      className="space-y-4"
    >
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-1">
              <CardTitle
                id="compatibility-report-heading"
                className="flex items-center gap-2 text-base sm:text-lg"
              >
                <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>Hardware Compatibility Verification</span>
              </CardTitle>
              <CardDescription>
                Rule-by-rule verification separating confirmed matches, hard conflicts, and missing
                catalogue specs.{engineVersion ? ` Engine v${engineVersion}.` : ""}
              </CardDescription>
            </div>
            <Badge variant={overallMeta.variant} data-testid="compatibility-overall-badge">
              <OverallIcon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{overallMeta.label}</span>
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {findings.length === 0 && legacyErrors.length === 0 && legacyWarnings.length === 0 ? (
            <Alert variant="info">
              <Cpu className="h-4 w-4" aria-hidden="true" />
              <AlertTitle>Add Components to Begin Validation</AlertTitle>
              <AlertDescription>
                Select at least two hardware components (such as Processor and Motherboard) to run
                socket, memory, physical clearance, storage lane, and power connector checks.
              </AlertDescription>
            </Alert>
          ) : null}

          {incompatible.length > 0 ? (
            <div className="space-y-2.5">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold text-error uppercase">
                <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Incompatible Combinations ({incompatible.length})</span>
              </h3>
              <div className="space-y-2.5">
                {incompatible.map((f) => (
                  <FindingCard key={f.ruleId} finding={f} />
                ))}
              </div>
            </div>
          ) : legacyErrors.length > 0 ? (
            <Alert variant="error">
              <AlertTitle>Blocking Conflicts</AlertTitle>
              <AlertDescription>
                <ul className="mt-1 list-disc space-y-1 pl-4 text-xs">
                  {legacyErrors.map((err) => (
                    <li key={err}>{err}</li>
                  ))}
                </ul>
              </AlertDescription>
            </Alert>
          ) : null}

          {needsReview.length > 0 ? (
            <div className="space-y-2.5">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold text-warning uppercase">
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Needs Manual Review / Missing Specs ({needsReview.length})</span>
              </h3>
              <div className="space-y-2.5">
                {needsReview.map((f) => (
                  <FindingCard key={f.ruleId} finding={f} />
                ))}
              </div>
            </div>
          ) : legacyWarnings.length > 0 ? (
            <Alert variant="warning">
              <AlertTitle>Needs Review</AlertTitle>
              <AlertDescription>
                <ul className="mt-1 list-disc space-y-1 pl-4 text-xs">
                  {legacyWarnings.map((warn) => (
                    <li key={warn}>{warn}</li>
                  ))}
                </ul>
              </AlertDescription>
            </Alert>
          ) : null}

          {compatible.length > 0 ? (
            <div className="rounded-xl border border-border bg-surface-elevated p-3">
              <button
                type="button"
                onClick={() => setShowCompatibleDetails((prev) => !prev)}
                aria-expanded={showCompatibleDetails}
                className="flex min-h-10 w-full items-center justify-between gap-2 text-left text-xs font-semibold text-foreground"
              >
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
                  <span>Verified Compatible Checks ({compatible.length})</span>
                </span>
                <ChevronDown
                  className={`h-4 w-4 text-muted-foreground transition-transform ${
                    showCompatibleDetails ? "rotate-180" : ""
                  }`}
                  aria-hidden="true"
                />
              </button>
              {showCompatibleDetails ? (
                <div className="mt-3 space-y-2.5">
                  {compatible.map((f) => (
                    <FindingCard key={f.ruleId} finding={f} />
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
        </CardContent>
      </Card>

      <PsuBreakdownCard
        psuReport={psuReport}
        fallbackEstimatedWatts={evaluation?.estimatedLoadWatts ?? estimatedLoadWatts}
        fallbackRecommendedWatts={evaluation?.recommendedPsuWatts ?? recommendedPsuWatts}
      />
    </section>
  );
}
