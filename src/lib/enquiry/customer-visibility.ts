import type { EnquiryStatus } from "@/types/database.types";

export const CUSTOMER_STATUS_LABELS: Record<EnquiryStatus, string> = {
  NEW: "New",
  WHATSAPP_INITIATED: "WhatsApp Initiated",
  CONTACTED: "Contacted",
  UNDER_DISCUSSION: "Under Discussion",
  QUOTATION_SHARED: "Quotation Shared",
  CONFIRMED: "Confirmed",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

/**
 * Customer-facing descriptions matching Phase 27 Section 5 rules.
 * Shop-driven stages clearly indicate they represent recorded shop updates;
 * WhatsApp never claims verified message delivery or reading.
 */
export const CUSTOMER_VISIBLE_STATUS_DESCRIPTIONS: Record<EnquiryStatus, string> = {
  NEW: "Your enquiry has been created.",
  WHATSAPP_INITIATED: "You initiated the WhatsApp contact workflow.",
  CONTACTED: "The shop has recorded that it contacted you.",
  UNDER_DISCUSSION: "Your requirements are being discussed.",
  QUOTATION_SHARED: "The shop has recorded that a quotation was shared.",
  CONFIRMED: "The enquiry has been confirmed.",
  COMPLETED: "The enquiry has been marked completed.",
  CANCELLED: "The enquiry has been cancelled.",
};

export interface TimelineStatusHistoryEntry {
  id: string;
  fromStatus: EnquiryStatus | null;
  toStatus: EnquiryStatus;
  changeReason: string | null;
  createdAt: string;
}

export interface CustomerTimelineMilestone {
  status: EnquiryStatus;
  label: string;
  description: string;
  state: "completed" | "current" | "upcoming" | "cancelled";
  recordedAt: string | null;
  isShopRecordedUpdate: boolean;
}

const STANDARD_MILESTONE_ORDER: EnquiryStatus[] = [
  "NEW",
  "WHATSAPP_INITIATED",
  "CONTACTED",
  "UNDER_DISCUSSION",
  "QUOTATION_SHARED",
  "CONFIRMED",
  "COMPLETED",
];

const SHOP_RECORDED_STATUSES = new Set<EnquiryStatus>([
  "CONTACTED",
  "UNDER_DISCUSSION",
  "QUOTATION_SHARED",
  "CONFIRMED",
  "COMPLETED",
  "CANCELLED",
]);

/**
 * Converts persisted `enquiry_status_history` and current status into a clear vertical
 * customer milestone sequence. Only reflects genuine database events.
 */
export function buildCustomerTimelineMilestones(
  currentStatus: EnquiryStatus,
  statusHistory: TimelineStatusHistoryEntry[],
): CustomerTimelineMilestone[] {
  const reachedAt = new Map<EnquiryStatus, string>();
  for (const h of statusHistory) {
    reachedAt.set(h.toStatus, h.createdAt);
  }

  if (currentStatus === "CANCELLED") {
    const reachedSequence = STANDARD_MILESTONE_ORDER.filter(
      (st) => st === "NEW" || reachedAt.has(st),
    );
    const items: CustomerTimelineMilestone[] = reachedSequence.map((st) => ({
      status: st,
      label: CUSTOMER_STATUS_LABELS[st],
      description: CUSTOMER_VISIBLE_STATUS_DESCRIPTIONS[st],
      state: "completed",
      recordedAt: reachedAt.get(st) ?? null,
      isShopRecordedUpdate: SHOP_RECORDED_STATUSES.has(st),
    }));

    items.push({
      status: "CANCELLED",
      label: CUSTOMER_STATUS_LABELS.CANCELLED,
      description: CUSTOMER_VISIBLE_STATUS_DESCRIPTIONS.CANCELLED,
      state: "cancelled",
      recordedAt: reachedAt.get("CANCELLED") ?? null,
      isShopRecordedUpdate: true,
    });

    return items;
  }

  const effectiveOrder = STANDARD_MILESTONE_ORDER.filter((st) => {
    if (st === "WHATSAPP_INITIATED") {
      return currentStatus === "WHATSAPP_INITIATED" || reachedAt.has("WHATSAPP_INITIATED");
    }
    return true;
  });

  const currentIdx = Math.max(0, effectiveOrder.indexOf(currentStatus));

  return effectiveOrder.map((st, idx) => {
    let state: CustomerTimelineMilestone["state"] = "upcoming";
    if (idx < currentIdx) {
      state = "completed";
    } else if (idx === currentIdx) {
      state = currentStatus === "COMPLETED" ? "completed" : "current";
    }

    return {
      status: st,
      label: CUSTOMER_STATUS_LABELS[st],
      description: CUSTOMER_VISIBLE_STATUS_DESCRIPTIONS[st],
      state,
      recordedAt: reachedAt.get(st) ?? null,
      isShopRecordedUpdate: SHOP_RECORDED_STATUSES.has(st),
    };
  });
}
