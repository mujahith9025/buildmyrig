import { Badge, type BadgeProps } from "@/components/ui/badge";
import type {
  CompatibilityStatus,
  EnquiryStatus,
  ShopApprovalStatus,
} from "@/types/database.types";

type StatusKind =
  CompatibilityStatus | EnquiryStatus | ShopApprovalStatus | "FOUNDATION" | "READY" | "LIVE";

const STATUS_MAP: Record<StatusKind, { label: string; variant: BadgeProps["variant"] }> = {
  COMPATIBLE: { label: "Compatible", variant: "success" },
  COMPATIBLE_WITH_WARNINGS: { label: "Needs Review", variant: "warning" },
  INCOMPATIBLE: { label: "Incompatible", variant: "error" },
  NEW: { label: "New", variant: "info" },
  WHATSAPP_INITIATED: { label: "WhatsApp Initiated", variant: "primary" },
  CONTACTED: { label: "Contacted", variant: "primary" },
  UNDER_DISCUSSION: { label: "Under Discussion", variant: "warning" },
  QUOTATION_SHARED: { label: "Quotation Shared", variant: "info" },
  CONFIRMED: { label: "Confirmed", variant: "success" },
  COMPLETED: { label: "Completed", variant: "success" },
  CANCELLED: { label: "Cancelled", variant: "error" },
  PENDING_APPROVAL: { label: "Pending Approval", variant: "warning" },
  APPROVED: { label: "Approved", variant: "success" },
  REJECTED: { label: "Rejected", variant: "error" },
  SUSPENDED: { label: "Suspended", variant: "error" },
  FOUNDATION: { label: "Phase 11 Foundation", variant: "info" },
  READY: { label: "Configured", variant: "success" },
  LIVE: { label: "Platform Live", variant: "success" },
};

export function StatusBadge({ status, className }: { status: StatusKind; className?: string }) {
  const mapped = STATUS_MAP[status];
  return (
    <Badge variant={mapped.variant} className={className}>
      {mapped.label}
    </Badge>
  );
}
