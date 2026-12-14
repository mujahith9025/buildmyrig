"use client";

import { CheckCircle2, Circle, Clock, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  buildCustomerTimelineMilestones,
  CUSTOMER_STATUS_LABELS,
  type TimelineStatusHistoryEntry,
} from "@/lib/enquiry/customer-visibility";
import { cn } from "@/lib/utils";
import type { EnquiryStatus } from "@/types/database.types";

export function CustomerStatusTimeline({
  currentStatus,
  statusHistory,
}: {
  currentStatus: EnquiryStatus;
  statusHistory: TimelineStatusHistoryEntry[];
}) {
  const milestones = buildCustomerTimelineMilestones(currentStatus, statusHistory);

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border bg-surface-elevated p-3.5 text-xs text-muted-foreground">
        Current stage:{" "}
        <strong className="text-foreground">{CUSTOMER_STATUS_LABELS[currentStatus]}</strong>. Shop
        consultation steps reflect recorded updates from the selected shop.
      </div>

      <ol className="relative space-y-4 pl-7" aria-label="Customer enquiry status timeline">
        {milestones.map((step, index) => {
          const isLast = index === milestones.length - 1;
          return (
            <li key={step.status} className="relative">
              {!isLast ? (
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute -left-[19px] top-6 h-[calc(100%+0.5rem)] w-0.5",
                    step.state === "completed" ? "bg-success" : "bg-border",
                  )}
                />
              ) : null}

              <span className="absolute -left-7 top-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-surface">
                {step.state === "completed" ? (
                  <CheckCircle2 className="h-5 w-5 text-success" aria-hidden="true" />
                ) : step.state === "current" ? (
                  <Clock className="h-5 w-5 text-primary" aria-hidden="true" />
                ) : step.state === "cancelled" ? (
                  <XCircle className="h-5 w-5 text-error" aria-hidden="true" />
                ) : (
                  <Circle className="h-5 w-5 text-muted-foreground/50" aria-hidden="true" />
                )}
              </span>

              <div
                className={cn(
                  "rounded-xl border p-3 text-xs transition-colors",
                  step.state === "current"
                    ? "border-primary/50 bg-primary/10"
                    : step.state === "cancelled"
                      ? "border-error/40 bg-error/5"
                      : step.state === "completed"
                        ? "border-border bg-surface-elevated"
                        : "border-border/60 bg-surface opacity-75",
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-foreground">{step.label}</span>
                    {step.state === "current" ? <Badge variant="primary">Current</Badge> : null}
                    {step.isShopRecordedUpdate &&
                    (step.state === "completed" ||
                      step.state === "current" ||
                      step.state === "cancelled") ? (
                      <Badge variant="neutral" className="text-[10px]">
                        Recorded shop update
                      </Badge>
                    ) : null}
                  </div>
                  {step.recordedAt ? (
                    <span className="text-[11px] text-muted-foreground">
                      {new Date(step.recordedAt).toLocaleString()}
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 text-muted-foreground">{step.description}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
