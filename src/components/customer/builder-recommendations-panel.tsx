"use client";

import Link from "next/link";
import { Check, Sparkles, ThumbsDown, ThumbsUp, Wrench } from "lucide-react";
import { useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { BuilderSelectedSlotItem } from "@/lib/builder/compatibility";
import type { PcBuildPurpose } from "@/lib/builder/selection-rules";
import type {
  AlternativeComponentSuggestion,
  SmartBuildRecommendation,
  SmartRecommendationEvaluation,
} from "@/lib/recommendations/engine";
import type { PublicComponentDto } from "@/services/catalogue.service";

interface BuilderRecommendationsPanelProps {
  buildId: string | null;
  purpose: PcBuildPurpose | null;
  shopSlug: string | null;
  items: BuilderSelectedSlotItem[];
  isCustomerAuthenticated: boolean;
  onApplyComponent: (comp: PublicComponentDto, replaceComponentId?: string | null) => void;
}

export function BuilderRecommendationsPanel({
  buildId,
  purpose,
  shopSlug,
  items,
  isCustomerAuthenticated,
  onApplyComponent,
}: BuilderRecommendationsPanelProps) {
  const [evaluation, setEvaluation] = useState<SmartRecommendationEvaluation | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [dismissedKeys, setDismissedKeys] = useState<Record<string, boolean>>({});
  const [acceptedKeys, setAcceptedKeys] = useState<Record<string, boolean>>({});

  // On-demand alternatives lookup for selected items (e.g. unavailable or conflicting slot)
  const [altTargetId, setAltTargetId] = useState<string>("");
  const [alternatives, setAlternatives] = useState<AlternativeComponentSuggestion[]>([]);
  const [loadingAlts, setLoadingAlts] = useState(false);

  async function handleGenerateRecommendations() {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/v1/recommendations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          buildId,
          purpose,
          shopSlug,
          items: items.map((i) => ({ componentId: i.component.id, quantity: i.quantity })),
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: SmartRecommendationEvaluation;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        setErrorMsg(json.error?.message ?? "Unable to evaluate recommendations right now.");
        return;
      }
      setEvaluation(json.data);
    } catch {
      setErrorMsg("Network error while evaluating smart recommendations.");
    } finally {
      setLoading(false);
    }
  }

  async function handleFindAlternatives(componentId: string) {
    if (!componentId) return;
    setAltTargetId(componentId);
    setLoadingAlts(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/v1/recommendations/alternatives", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          componentId,
          purpose,
          shopSlug,
          buildItems: items.map((i) => ({ componentId: i.component.id, quantity: i.quantity })),
          limit: 5,
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: { alternatives: AlternativeComponentSuggestion[] };
        error?: { message?: string };
      };
      if (res.ok && json.ok && json.data) {
        setAlternatives(json.data.alternatives);
      } else {
        setErrorMsg(json.error?.message ?? "Unable to load alternatives.");
      }
    } finally {
      setLoadingAlts(false);
    }
  }

  async function recordDecision(rec: SmartBuildRecommendation, decision: "ACCEPTED" | "REJECTED") {
    if (decision === "REJECTED") {
      setDismissedKeys((prev) => ({ ...prev, [rec.recommendationKey]: true }));
    } else {
      setAcceptedKeys((prev) => ({ ...prev, [rec.recommendationKey]: true }));
      onApplyComponent(rec.suggestedComponent, rec.targetComponentId);
    }

    if (isCustomerAuthenticated) {
      await fetch("/api/v1/recommendations/decision", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          buildId,
          recommendationKey: rec.recommendationKey,
          ruleCode: rec.ruleCode,
          suggestedComponentId: rec.suggestedComponent.id,
          decision,
        }),
      }).catch(() => undefined);
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Smart Upgrade &amp; Alternative Suggestions</span>
            </CardTitle>
            <CardDescription>
              Rule-based recommendations checked against hardware compatibility, PSU headroom, PC
              purpose, and live shop availability. Saved builds remain unchanged until you accept
              and save.
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            loading={loading}
            onClick={() => void handleGenerateRecommendations()}
            className="min-h-11 shrink-0"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>Analyze Build</span>
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 text-xs">
        {errorMsg ? (
          <Alert variant="error">
            <AlertDescription>{errorMsg}</AlertDescription>
          </Alert>
        ) : null}

        {items.length > 0 ? (
          <div className="flex flex-col gap-2 rounded-xl border border-border bg-surface-elevated p-3 sm:flex-row sm:items-center">
            <select
              aria-label="Select a built part to find compatible alternatives"
              value={altTargetId}
              onChange={(e) => setAltTargetId(e.target.value)}
              className="min-h-10 flex-1 rounded-lg border border-border bg-surface px-2.5 text-xs"
            >
              <option value="">Choose a selected component for compatible alternatives...</option>
              {items.map((item) => (
                <option key={item.component.id} value={item.component.id}>
                  {item.component.category.name}: {item.component.brand} {item.component.modelName}
                </option>
              ))}
            </select>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!altTargetId}
              loading={loadingAlts}
              onClick={() => void handleFindAlternatives(altTargetId)}
              className="min-h-10 shrink-0"
            >
              <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Find Alternatives</span>
            </Button>
          </div>
        ) : null}

        {alternatives.length > 0 ? (
          <div className="space-y-2 rounded-xl border border-primary/30 bg-surface-elevated p-3">
            <p className="font-semibold text-foreground">
              Compatibility-Checked Alternatives ({alternatives.length})
            </p>
            {alternatives.map((alt) => (
              <div
                key={alt.component.id}
                className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-foreground">
                      {alt.component.brand} {alt.component.modelName}
                    </span>
                    <Badge
                      variant={alt.compatibilityOutcome === "COMPATIBLE" ? "success" : "warning"}
                    >
                      {alt.compatibilityOutcome}
                    </Badge>
                    <Badge variant={alt.selectableAtShop ? "info" : "neutral"}>
                      {alt.availabilityStatus.replace(/_/g, " ")}
                    </Badge>
                  </div>
                  <p className="text-muted-foreground">{alt.compatibilitySummary}</p>
                  {alt.technicalDifferences.length > 0 ? (
                    <p className="font-mono text-[11px] text-primary">
                      {alt.technicalDifferences.join(" · ")}
                    </p>
                  ) : null}
                  {alt.limitations.length > 0 ? (
                    <p className="text-[11px] text-warning-fg">{alt.limitations.join(" ")}</p>
                  ) : null}
                </div>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => onApplyComponent(alt.component, altTargetId)}
                  className="min-h-10 shrink-0"
                >
                  Apply to Slot
                </Button>
              </div>
            ))}
          </div>
        ) : null}

        {evaluation ? (
          evaluation.recommendations.length === 0 ? (
            <Alert variant="success">
              <AlertTitle>No Pending Upgrade Warnings</AlertTitle>
              <AlertDescription className="text-xs">
                Your current parts align with our deterministic compatibility, headroom, and
                workload rules.
              </AlertDescription>
            </Alert>
          ) : (
            <div className="space-y-3">
              {evaluation.recommendations.map((rec) => {
                const isDismissed =
                  dismissedKeys[rec.recommendationKey] || rec.customerDecision === "REJECTED";
                const isAccepted =
                  acceptedKeys[rec.recommendationKey] || rec.customerDecision === "ACCEPTED";
                if (isDismissed) return null;

                return (
                  <div
                    key={rec.recommendationKey}
                    className="space-y-2 rounded-xl border border-border bg-surface-elevated p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge
                          variant={
                            rec.priority === "HIGH"
                              ? "error"
                              : rec.priority === "MEDIUM"
                                ? "warning"
                                : "info"
                          }
                        >
                          {rec.actionType} &middot; {rec.priority}
                        </Badge>
                        <span className="text-sm font-semibold text-foreground">
                          {rec.suggestedComponent.brand} {rec.suggestedComponent.modelName}
                        </span>
                      </div>
                      <div className="flex gap-1.5">
                        <Badge
                          variant={
                            rec.compatibilityOutcome === "COMPATIBLE" ? "success" : "warning"
                          }
                        >
                          {rec.compatibilityOutcome}
                        </Badge>
                        <Badge
                          variant={
                            rec.availabilityStatus === "AVAILABLE" ||
                            rec.availabilityStatus === "LIMITED"
                              ? "info"
                              : "neutral"
                          }
                        >
                          {rec.availabilityStatus.replace(/_/g, " ")}
                        </Badge>
                      </div>
                    </div>

                    <p className="text-foreground">{rec.reason}</p>
                    <p className="font-medium text-primary">Improvement: {rec.specImprovement}</p>
                    {rec.relatedComponents.length > 0 ? (
                      <p className="text-[11px] text-muted-foreground">
                        Checked against: {rec.relatedComponents.join(", ")}
                      </p>
                    ) : null}
                    {rec.limitations.length > 0 ? (
                      <p className="text-[11px] text-warning-fg">
                        Limitations: {rec.limitations.join(" ")}
                      </p>
                    ) : null}

                    <div className="flex flex-wrap gap-2 pt-1">
                      <Button
                        type="button"
                        size="sm"
                        variant={isAccepted ? "secondary" : "primary"}
                        onClick={() => void recordDecision(rec, "ACCEPTED")}
                        className="min-h-10"
                      >
                        {isAccepted ? (
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>{isAccepted ? "Applied to Draft" : "Accept & Apply"}</span>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        asChild
                        className="min-h-10"
                      >
                        <Link href={`/components/${rec.suggestedComponent.slug}`}>Inspect</Link>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => void recordDecision(rec, "REJECTED")}
                        className="min-h-10"
                      >
                        <ThumbsDown className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Dismiss</span>
                      </Button>
                    </div>
                  </div>
                );
              })}
              <p className="text-[11px] text-muted-foreground">
                {evaluation.ruleLimitationsNotice}
              </p>
            </div>
          )
        ) : (
          <p className="text-muted-foreground">
            Click <strong>Analyze Build</strong> at any time for transparent hardware upgrade or
            replacement suggestions tailored to your PC purpose and selected shop&apos;s stock.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
