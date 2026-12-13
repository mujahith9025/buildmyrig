"use client";

import Link from "next/link";
import { ArrowLeft, CheckCircle2, HelpCircle, PlayCircle, ShieldOff, XCircle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/shared/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { ShopDetailView } from "@/services/admin.service";

export function AdminShopDetailClient({ initialDetail }: { initialDetail: ShopDetailView }) {
  const [detail, setDetail] = useState(initialDetail);
  const [reasonNote, setReasonNote] = useState("");
  const [submittingAction, setSubmittingAction] = useState<string | null>(null);

  const { shop, owner, history } = detail;

  async function executeAction(
    action: "APPROVE" | "REJECT" | "REQUEST_INFO" | "SUSPEND" | "REACTIVATE",
  ) {
    if (
      (action === "REJECT" || action === "REQUEST_INFO" || action === "SUSPEND") &&
      reasonNote.trim().length < 5
    ) {
      toast.error("Please enter a reason or note of at least 5 characters first.");
      return;
    }

    setSubmittingAction(action);
    try {
      const res = await fetch(`/api/v1/admin/shops/${shop.id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          reason: reasonNote.trim() || undefined,
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: { shop: ShopDetailView["shop"]; deliveryNote: string };
        error?: { message: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        toast.error(json.error?.message ?? "Action could not be completed.");
        return;
      }

      const detailRes = await fetch(`/api/v1/admin/shops/${shop.id}`, { cache: "no-store" });
      const refreshed = (await detailRes.json()) as { ok: boolean; data?: ShopDetailView };
      if (detailRes.ok && refreshed.ok && refreshed.data) {
        setDetail(refreshed.data);
      } else {
        setDetail((prev) => ({ ...prev, shop: json.data!.shop }));
      }
      setReasonNote("");
      toast.success(`Shop status updated to ${json.data.shop.approval_status}.`);
    } catch {
      toast.error("Network error while reviewing shop application.");
    } finally {
      setSubmittingAction(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <Button variant="ghost" size="sm" asChild className="-ml-3">
            <Link href="/admin/shops">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to Shops</span>
            </Link>
          </Button>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
              {shop.name}
            </h1>
            <StatusBadge status={shop.approval_status} />
          </div>
          <p className="text-sm text-muted-foreground">
            {shop.city}, {shop.state} &middot; Slug: <code className="font-mono">{shop.slug}</code>
          </p>
        </div>
      </div>

      {shop.rejection_reason ? (
        <Alert variant="error">
          <AlertTitle>Current Rejection Reason</AlertTitle>
          <AlertDescription>{shop.rejection_reason}</AlertDescription>
        </Alert>
      ) : null}

      {shop.info_request_note ? (
        <Alert variant="warning">
          <AlertTitle>Requested Additional Information</AlertTitle>
          <AlertDescription>{shop.info_request_note}</AlertDescription>
        </Alert>
      ) : null}

      {shop.suspension_reason ? (
        <Alert variant="error">
          <AlertTitle>Suspension Reason</AlertTitle>
          <AlertDescription>
            {shop.suspension_reason}
            {shop.suspended_at
              ? ` (Suspended ${new Date(shop.suspended_at).toLocaleString()})`
              : ""}
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Shop Identity &amp; Business Details</CardTitle>
            <CardDescription>Verified details submitted for platform onboarding.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5 text-sm">
            <div>
              <span className="text-muted-foreground">Legal Name:</span>{" "}
              <span className="font-medium">{shop.legal_business_name ?? "Not provided"}</span>
            </div>
            <div>
              <span className="text-muted-foreground">GST / Reg No:</span>{" "}
              <span className="font-mono">{shop.gst_or_reg_no ?? "Not provided"}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Contact Email:</span> {shop.contact_email}
            </div>
            <div>
              <span className="text-muted-foreground">Desk Phone:</span>{" "}
              <span className="font-mono">{shop.contact_phone}</span>
            </div>
            <div>
              <span className="text-muted-foreground">WhatsApp Number:</span>{" "}
              <span className="font-mono">{shop.whatsapp_number}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Address:</span> {shop.address_line1},{" "}
              {shop.city}, {shop.state} {shop.pincode}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Owner Account</CardTitle>
            <CardDescription>Owner profile linked to this shop entity.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5 text-sm">
            <div>
              <span className="text-muted-foreground">Full Name:</span>{" "}
              <span className="font-medium">{owner?.full_name ?? "Unknown"}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Email:</span> {owner?.email ?? "Unknown"}
            </div>
            <div>
              <span className="text-muted-foreground">Phone:</span>{" "}
              <span className="font-mono">{owner?.phone ?? "Not provided"}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Account Status:</span>{" "}
              <span className="font-semibold">{owner?.account_status ?? "Unknown"}</span>
            </div>
            {shop.reactivated_at ? (
              <div>
                <span className="text-muted-foreground">Last Reactivated:</span>{" "}
                {new Date(shop.reactivated_at).toLocaleString()}
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Governance Lifecycle Actions</CardTitle>
          <CardDescription>
            Every status change executes server-side authorization, notifies the owner, and writes
            an immutable audit entry.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="governance-reason" className="block text-sm font-medium">
              Review Note / Rejection Reason / Suspension Reason
            </label>
            <Input
              id="governance-reason"
              value={reasonNote}
              onChange={(e) => setReasonNote(e.target.value)}
              placeholder="Required when rejecting, requesting additional info, or suspending..."
            />
          </div>

          <div className="flex flex-wrap gap-2.5">
            {shop.approval_status === "PENDING_APPROVAL" || shop.approval_status === "REJECTED" ? (
              <Button
                type="button"
                variant="accent"
                loading={submittingAction === "APPROVE"}
                onClick={() => executeAction("APPROVE")}
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>Approve &amp; Activate Shop</span>
              </Button>
            ) : null}

            {shop.approval_status === "PENDING_APPROVAL" ? (
              <>
                <Button
                  type="button"
                  variant="secondary"
                  loading={submittingAction === "REQUEST_INFO"}
                  onClick={() => executeAction("REQUEST_INFO")}
                >
                  <HelpCircle className="h-4 w-4" aria-hidden="true" />
                  <span>Request Info</span>
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  loading={submittingAction === "REJECT"}
                  onClick={() => executeAction("REJECT")}
                >
                  <XCircle className="h-4 w-4" aria-hidden="true" />
                  <span>Reject Application</span>
                </Button>
              </>
            ) : null}

            {shop.approval_status === "APPROVED" ? (
              <Button
                type="button"
                variant="destructive"
                loading={submittingAction === "SUSPEND"}
                onClick={() => executeAction("SUSPEND")}
              >
                <ShieldOff className="h-4 w-4" aria-hidden="true" />
                <span>Suspend Shop</span>
              </Button>
            ) : null}

            {shop.approval_status === "SUSPENDED" ? (
              <Button
                type="button"
                variant="accent"
                loading={submittingAction === "REACTIVATE"}
                onClick={() => executeAction("REACTIVATE")}
              >
                <PlayCircle className="h-4 w-4" aria-hidden="true" />
                <span>Reactivate Shop</span>
              </Button>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Approval &amp; Governance History</CardTitle>
          <CardDescription>Immutable chronological record for this shop.</CardDescription>
        </CardHeader>
        <CardContent>
          {history.length === 0 ? (
            <p className="text-sm text-muted-foreground">No governance events recorded yet.</p>
          ) : (
            <ul className="space-y-2.5">
              {history.map((item) => (
                <li
                  key={item.id}
                  className="rounded-lg border border-border bg-surface-elevated p-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-primary">{item.action}</span>
                    <span className="font-mono text-muted-foreground tabular-nums">
                      {new Date(item.created_at).toLocaleString()}
                    </span>
                  </div>
                  <p className="mt-1 text-muted-foreground">
                    Actor: {item.actor_user_id ?? "System"} ({item.actor_role ?? "SYSTEM"})
                  </p>
                  {item.after_state ? (
                    <pre className="mt-2 overflow-x-auto rounded bg-surface p-2 font-mono text-[11px]">
                      {JSON.stringify(item.after_state, null, 2)}
                    </pre>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
