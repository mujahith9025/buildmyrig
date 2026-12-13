import { redirect } from "next/navigation";
import { LogoutButton } from "@/components/shared/logout-button";
import { StatusBadge } from "@/components/shared/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requirePageAccess } from "@/lib/auth/page-guards";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export default async function ShopPendingPage() {
  const context = await requirePageAccess(["SHOP_OWNER"], { loginPath: "/shop/login" });
  if (context.shopApprovalStatus === "APPROVED") {
    redirect("/shop/dashboard");
  }

  const supabase = await getSupabaseServerClient();
  const { data: shop } = supabase
    ? await supabase
        .from("shops")
        .select(
          "name, approval_status, rejection_reason, info_request_note, suspension_reason, updated_at",
        )
        .eq("owner_user_id", context.userId)
        .is("deleted_at", null)
        .maybeSingle()
    : { data: null };

  const status = shop?.approval_status ?? context.shopApprovalStatus ?? "PENDING_APPROVAL";

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <StatusBadge status={status} />
            <span className="text-xs font-medium text-muted-foreground">Shop Onboarding Gate</span>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            {status === "REJECTED"
              ? "Shop Application Rejected"
              : status === "SUSPENDED"
                ? "Shop Account Suspended"
                : "Shop Approval Pending"}
          </h1>
          <p className="text-sm text-muted-foreground sm:text-base">
            Operational shop management (inventory, enquiries, customer lists, and reports) stays
            locked until your shop profile is approved and active.
          </p>
        </div>
        <LogoutButton redirectTo="/shop/login" />
      </div>

      {status === "REJECTED" ? (
        <Alert variant="error">
          <AlertTitle>Application Needs Revision</AlertTitle>
          <AlertDescription>
            {shop?.rejection_reason ??
              "Please review your business details and contact platform administration."}
          </AlertDescription>
        </Alert>
      ) : status === "SUSPENDED" ? (
        <Alert variant="error">
          <AlertTitle>Operational Access Temporarily Suspended</AlertTitle>
          <AlertDescription>
            {shop?.suspension_reason ??
              "This shop profile has been suspended by a Super Admin. Contact support for review."}
          </AlertDescription>
        </Alert>
      ) : (
        <Alert variant="warning">
          <AlertTitle>Awaiting Super Admin Verification</AlertTitle>
          <AlertDescription>
            Your submission for <strong>{shop?.name ?? "your computer shop"}</strong> is currently
            under review. You will automatically unlock the Shop Dashboard once approved.
          </AlertDescription>
        </Alert>
      )}

      {status === "PENDING_APPROVAL" && shop?.info_request_note ? (
        <Alert variant="info">
          <AlertTitle>Additional Information Requested by Admin</AlertTitle>
          <AlertDescription>{shop.info_request_note}</AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Application Status Details</CardTitle>
          <CardDescription>Verified server-side from your shop record.</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <div className="rounded-lg border border-border bg-surface-elevated p-3">
            <p className="text-xs text-muted-foreground">Shop Name</p>
            <p className="mt-1 font-medium">{shop?.name ?? "Pending Shop Profile"}</p>
          </div>
          <div className="rounded-lg border border-border bg-surface-elevated p-3">
            <p className="text-xs text-muted-foreground">Owner Account</p>
            <p className="mt-1 font-medium">{context.email}</p>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
