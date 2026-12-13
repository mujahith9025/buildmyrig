import { AppError } from "@/lib/api/errors";
import { hasShopPermission } from "@/lib/auth/permissions";
import type { EnquiryStatus, ShopMemberRole } from "@/types/database.types";

export const ENQUIRY_STATUS_LABELS: Record<EnquiryStatus, string> = {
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
 * Approved business state machine preventing arbitrary pipeline skips while supporting
 * controlled reopening from Cancelled back to Under Discussion with mandatory reason.
 */
export const ENQUIRY_STATUS_TRANSITIONS: Record<EnquiryStatus, readonly EnquiryStatus[]> = {
  NEW: ["WHATSAPP_INITIATED", "CONTACTED", "CANCELLED"],
  WHATSAPP_INITIATED: ["CONTACTED", "UNDER_DISCUSSION", "CANCELLED"],
  CONTACTED: ["UNDER_DISCUSSION", "QUOTATION_SHARED", "CANCELLED"],
  UNDER_DISCUSSION: ["QUOTATION_SHARED", "CANCELLED"],
  QUOTATION_SHARED: ["CONFIRMED", "UNDER_DISCUSSION", "CANCELLED"],
  CONFIRMED: ["COMPLETED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: ["UNDER_DISCUSSION"],
};

export const TERMINAL_OR_COMMERCIAL_STATUSES = new Set<EnquiryStatus>([
  "QUOTATION_SHARED",
  "CONFIRMED",
  "COMPLETED",
  "CANCELLED",
]);

export const STAFF_ALLOWED_SHOP_TRANSITIONS = new Set<EnquiryStatus>([
  "CONTACTED",
  "UNDER_DISCUSSION",
]);

export interface TransitionValidationResult {
  permitted: boolean;
  isReopening: boolean;
  reasonRequired: boolean;
  permittedNextStatuses: EnquiryStatus[];
  errorMessage: string | null;
}

/**
 * Returns every status a given shop member role is allowed to transition into from `fromStatus`.
 */
export function getPermittedNextStatusesForRole(
  fromStatus: EnquiryStatus,
  memberRole: ShopMemberRole,
): EnquiryStatus[] {
  const workflowNext = ENQUIRY_STATUS_TRANSITIONS[fromStatus] ?? [];
  const canTerminal = hasShopPermission(memberRole, "SHOP_ENQUIRY_STATUS_TERMINAL");

  return workflowNext.filter((candidate) => {
    // Reopening from Cancelled is restricted to Shop Owner / Manager
    if (fromStatus === "CANCELLED") {
      return canTerminal;
    }
    if (TERMINAL_OR_COMMERCIAL_STATUSES.has(candidate)) {
      return canTerminal;
    }
    return canTerminal || STAFF_ALLOWED_SHOP_TRANSITIONS.has(candidate);
  });
}

/**
 * Validates requested status transitions against workflow sequence, role permissions,
 * and mandatory reason requirements for Cancellation / Reopening.
 */
export function validateEnquiryStatusTransition(params: {
  fromStatus: EnquiryStatus;
  toStatus: EnquiryStatus;
  reason?: string | null;
  memberRole: ShopMemberRole;
}): TransitionValidationResult {
  const { fromStatus, toStatus, reason, memberRole } = params;
  const workflowAllowed = ENQUIRY_STATUS_TRANSITIONS[fromStatus] ?? [];
  const roleAllowed = getPermittedNextStatusesForRole(fromStatus, memberRole);
  const isReopening = fromStatus === "CANCELLED" && toStatus === "UNDER_DISCUSSION";
  const reasonRequired = toStatus === "CANCELLED" || isReopening;

  if (fromStatus === toStatus) {
    return {
      permitted: true,
      isReopening: false,
      reasonRequired: false,
      permittedNextStatuses: roleAllowed,
      errorMessage: null,
    };
  }

  if (!workflowAllowed.includes(toStatus)) {
    const allowedText =
      workflowAllowed.length > 0
        ? workflowAllowed.map((s) => ENQUIRY_STATUS_LABELS[s]).join(", ")
        : "None (Completed is a final state)";
    return {
      permitted: false,
      isReopening,
      reasonRequired,
      permittedNextStatuses: roleAllowed,
      errorMessage: `Cannot jump directly from ${ENQUIRY_STATUS_LABELS[fromStatus]} to ${ENQUIRY_STATUS_LABELS[toStatus]}. Permitted next statuses: ${allowedText}.`,
    };
  }

  if (!roleAllowed.includes(toStatus)) {
    return {
      permitted: false,
      isReopening,
      reasonRequired,
      permittedNextStatuses: roleAllowed,
      errorMessage: `Role ${memberRole} does not have permission to transition enquiries to ${ENQUIRY_STATUS_LABELS[toStatus]}.`,
    };
  }

  const cleanReason = reason?.trim() ?? "";
  if (reasonRequired && cleanReason.length < 5) {
    return {
      permitted: false,
      isReopening,
      reasonRequired,
      permittedNextStatuses: roleAllowed,
      errorMessage:
        toStatus === "CANCELLED"
          ? "A cancellation reason (at least 5 characters) is required."
          : "A reopening reason (at least 5 characters) is required to restore a cancelled enquiry.",
    };
  }

  return {
    permitted: true,
    isReopening,
    reasonRequired,
    permittedNextStatuses: roleAllowed,
    errorMessage: null,
  };
}

export function assertValidEnquiryStatusTransition(params: {
  fromStatus: EnquiryStatus;
  toStatus: EnquiryStatus;
  reason?: string | null;
  memberRole: ShopMemberRole;
}): TransitionValidationResult {
  const result = validateEnquiryStatusTransition(params);
  if (!result.permitted) {
    const isRoleForbidden =
      (ENQUIRY_STATUS_TRANSITIONS[params.fromStatus] ?? []).includes(params.toStatus) &&
      !result.permittedNextStatuses.includes(params.toStatus);
    throw new AppError(
      isRoleForbidden ? "FORBIDDEN" : "VALIDATION_ERROR",
      result.errorMessage ?? "Invalid enquiry status transition.",
      isRoleForbidden ? 403 : 400,
      {
        fromStatus: params.fromStatus,
        toStatus: params.toStatus,
        permittedNextStatuses: result.permittedNextStatuses,
      },
    );
  }
  return result;
}

/**
 * Maps customer-visible lifecycle status transitions to Phase 27 notification events.
 * Strictly omits private internal notes, quote amounts, and shop-internal workflow fields.
 */
export function resolveCustomerNotificationForStatus(params: {
  toStatus: EnquiryStatus;
  enquiryNo: string;
  buildName: string;
  shopName: string;
  isReopening: boolean;
}): { eventType: string; title: string; body: string } | null {
  const { toStatus, enquiryNo, buildName, shopName, isReopening } = params;

  if (isReopening) {
    return {
      eventType: "ENQUIRY_STATUS_CHANGED",
      title: `Enquiry ${enquiryNo} Reopened`,
      body: `${shopName} reopened your PC build enquiry for "${buildName}" and resumed discussion.`,
    };
  }

  switch (toStatus) {
    case "CONTACTED":
      return {
        eventType: "ENQUIRY_CONTACTED",
        title: `${shopName} Marked ${enquiryNo} Contacted`,
        body: `Your custom PC enquiry for "${buildName}" is now marked Contacted.`,
      };
    case "UNDER_DISCUSSION":
      return {
        eventType: "ENQUIRY_STATUS_CHANGED",
        title: `Enquiry ${enquiryNo} Under Discussion`,
        body: `${shopName} started reviewing specifications for "${buildName}".`,
      };
    case "QUOTATION_SHARED":
      return {
        eventType: "ENQUIRY_QUOTATION_SHARED",
        title: `Quotation Status Updated for ${enquiryNo}`,
        body: `${shopName} recorded that a quotation was shared directly for "${buildName}".`,
      };
    case "CONFIRMED":
      return {
        eventType: "ENQUIRY_CONFIRMED",
        title: `Enquiry ${enquiryNo} Confirmed`,
        body: `Your custom PC build enquiry for "${buildName}" has been confirmed with ${shopName}.`,
      };
    case "COMPLETED":
      return {
        eventType: "ENQUIRY_COMPLETED",
        title: `Enquiry ${enquiryNo} Completed`,
        body: `${shopName} marked your custom PC enquiry for "${buildName}" Completed.`,
      };
    case "CANCELLED":
      return {
        eventType: "ENQUIRY_CANCELLED",
        title: `Enquiry ${enquiryNo} Cancelled`,
        body: `Your PC build enquiry for "${buildName}" at ${shopName} was cancelled.`,
      };
    default:
      return null;
  }
}
