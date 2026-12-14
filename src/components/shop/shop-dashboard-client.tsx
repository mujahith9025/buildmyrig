import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Inbox,
  Package,
  Settings,
  Store,
  Users,
} from "lucide-react";
import { StatusBadge } from "@/components/shared/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { ShopEnquiryDashboardMetricsDto } from "@/services/shop-enquiry.service";
import type { ShopInventoryDashboardSummary } from "@/services/shop-inventory.service";
import type { ShopDashboardSummary } from "@/services/shop.service";

export function ShopDashboardClient({
  summary,
  inventorySummary = null,
  enquiryMetrics = null,
}: {
  summary: ShopDashboardSummary;
  inventorySummary?: ShopInventoryDashboardSummary | null;
  enquiryMetrics?: ShopEnquiryDashboardMetricsDto | null;
}) {
  const { shop, memberRole, completion, memberCount, optionalModules, recentNotifications } =
    summary;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={shop.approval_status} />
            <Badge variant={shop.is_active ? "success" : "warning"}>
              {shop.is_active ? "Storefront Active" : "Storefront Paused"}
            </Badge>
            <Badge variant="neutral">{memberRole}</Badge>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            {shop.name}
          </h1>
          <p className="text-sm text-muted-foreground">
            {shop.city}, {shop.state} &middot; WhatsApp:{" "}
            <span className="font-mono">{shop.whatsapp_number}</span>
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {shop.is_active ? (
            <Button variant="outline" asChild>
              <Link href={`/shops/${shop.slug}`}>
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                <span>Public Profile</span>
              </Link>
            </Button>
          ) : null}
          <Button asChild>
            <Link href="/shop/profile">
              <span>Manage Profile</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </div>

      {!shop.is_active ? (
        <Alert variant="warning">
          <AlertTitle>Storefront Visibility Paused</AlertTitle>
          <AlertDescription>
            Your shop remains <strong>APPROVED</strong>, but public customer discovery is paused
            until an Owner reactivates visibility in Shop Settings.
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card className="rounded-2xl transition-colors hover:border-primary/40">
          <CardHeader>
            <CardTitle>Profile Completion</CardTitle>
            <CardDescription>
              {completion.completedCount} of {completion.totalChecks} storefront fields ready
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="font-display text-3xl font-bold text-primary tabular-nums">
              {completion.percentage}%
            </p>
            <div className="h-2 w-full overflow-hidden rounded-full bg-surface-elevated">
              <div
                className="h-full rounded-full bg-primary transition-colors duration-300"
                style={{ width: `${completion.percentage}%` }}
              />
            </div>
            {completion.missingItems.length > 0 ? (
              <p className="text-xs text-muted-foreground">
                Next up: {completion.missingItems.slice(0, 2).join(", ")}
              </p>
            ) : (
              <p className="flex items-center gap-1.5 text-xs font-medium text-success-fg">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                All storefront essentials completed
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Active Team Members</CardTitle>
            <CardDescription>Scoped strictly to {shop.name}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="font-display text-3xl font-bold tabular-nums">{memberCount}</p>
            <Button variant="outline" size="sm" asChild>
              <Link href="/shop/settings">
                <Users className="h-4 w-4" aria-hidden="true" />
                <span>View Team &amp; Permissions</span>
              </Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Inventory &amp; Enquiries</CardTitle>
            <CardDescription>Shop-isolated operational module counters</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            <div className="space-y-2 rounded-lg border border-border bg-surface-elevated p-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-foreground">Inventory:</span>
                {inventorySummary ? (
                  <span className="font-mono font-semibold tabular-nums">
                    {inventorySummary.totalListed} listed
                  </span>
                ) : optionalModules.inventory.available ? (
                  <span className="font-mono font-semibold tabular-nums">
                    {optionalModules.inventory.count} components
                  </span>
                ) : (
                  <span className="text-muted-foreground">{optionalModules.inventory.note}</span>
                )}
              </div>
              {inventorySummary ? (
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="success">{inventorySummary.availableCount} available</Badge>
                  <Badge variant="warning">{inventorySummary.outOfStockCount} out of stock</Badge>
                  <Badge variant="neutral">{inventorySummary.unavailableCount} unavailable</Badge>
                </div>
              ) : null}
              {inventorySummary && inventorySummary.categoryBreakdown.length > 0 ? (
                <p className="text-[11px] text-muted-foreground">
                  Top categories:{" "}
                  {inventorySummary.categoryBreakdown
                    .slice(0, 3)
                    .map((cat) => `${cat.categoryName} (${cat.count})`)
                    .join(", ")}
                </p>
              ) : null}
              <Button variant="outline" size="sm" asChild className="w-full justify-between">
                <Link href="/shop/inventory">
                  <span>Open Shop Inventory</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </Button>
            </div>
            <div className="space-y-2 rounded-lg border border-border bg-surface-elevated p-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-foreground">Enquiries:</span>
                {enquiryMetrics ? (
                  <span className="font-mono font-semibold tabular-nums">
                    {enquiryMetrics.totalEnquiries} total
                  </span>
                ) : optionalModules.enquiries.available ? (
                  <span className="font-mono font-semibold tabular-nums">
                    {optionalModules.enquiries.count} enquiries
                  </span>
                ) : (
                  <span className="text-muted-foreground">{optionalModules.enquiries.note}</span>
                )}
              </div>
              <Button variant="outline" size="sm" asChild className="w-full justify-between">
                <Link href="/shop/enquiries">
                  <span>Open Enquiry Inbox</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Phase 25 Real-Time Shop-Scoped Enquiry Pipeline Metrics */}
      {enquiryMetrics ? (
        <Card id="shop-enquiry-metrics" className="rounded-2xl">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Inbox className="h-5 w-5 text-primary" aria-hidden="true" />
                  <span>Enquiry Pipeline Overview</span>
                </CardTitle>
                <CardDescription>
                  Live customer enquiries scoped exclusively to {shop.name}.
                </CardDescription>
              </div>
              <Button size="sm" asChild className="min-h-10">
                <Link href="/shop/enquiries">
                  <span>View Inbox ({enquiryMetrics.totalEnquiries})</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-3 lg:grid-cols-5">
              {[
                {
                  label: "Total Enquiries",
                  value: enquiryMetrics.totalEnquiries,
                  href: "/shop/enquiries",
                },
                {
                  label: "New",
                  value: enquiryMetrics.newCount,
                  href: "/shop/enquiries?status=NEW",
                },
                {
                  label: "WhatsApp Initiated",
                  value: enquiryMetrics.whatsappInitiatedCount,
                  href: "/shop/enquiries?status=WHATSAPP_INITIATED",
                },
                {
                  label: "Contacted",
                  value: enquiryMetrics.contactedCount,
                  href: "/shop/enquiries?status=CONTACTED",
                },
                {
                  label: "Under Discussion",
                  value: enquiryMetrics.underDiscussionCount,
                  href: "/shop/enquiries?status=UNDER_DISCUSSION",
                },
                {
                  label: "Quotation Shared",
                  value: enquiryMetrics.quotationSharedCount,
                  href: "/shop/enquiries?status=QUOTATION_SHARED",
                },
                {
                  label: "Confirmed",
                  value: enquiryMetrics.confirmedCount,
                  href: "/shop/enquiries?status=CONFIRMED",
                },
                {
                  label: "Completed",
                  value: enquiryMetrics.completedCount,
                  href: "/shop/enquiries?status=COMPLETED",
                },
                {
                  label: "Cancelled",
                  value: enquiryMetrics.cancelledCount,
                  href: "/shop/enquiries?status=CANCELLED",
                },
                {
                  label: "Pending Follow-Ups",
                  value: enquiryMetrics.pendingFollowUpsCount,
                  href: "/shop/enquiries?followUpFilter=DUE_OR_OVERDUE",
                },
              ].map((stat) => (
                <Link
                  key={stat.label}
                  href={stat.href}
                  className="rounded-xl border border-border bg-surface-elevated p-3 transition-colors hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <p className="text-[11px] text-muted-foreground">{stat.label}</p>
                  <p className="mt-1 font-mono text-xl font-bold text-foreground tabular-nums">
                    {stat.value}
                  </p>
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Quick Shop Actions</CardTitle>
            <CardDescription>
              Shortcuts for your authorized shop role ({memberRole}).
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Button variant="outline" asChild className="justify-start">
              <Link href="/shop/inventory">
                <Package className="h-4 w-4" aria-hidden="true" />
                <span>Manage Component Inventory</span>
              </Link>
            </Button>
            <Button variant="outline" asChild className="justify-start">
              <Link href="/shop/profile">
                <Store className="h-4 w-4" aria-hidden="true" />
                <span>Edit Shop Profile &amp; Media</span>
              </Link>
            </Button>
            <Button variant="outline" asChild className="justify-start">
              <Link href="/shop/settings">
                <Settings className="h-4 w-4" aria-hidden="true" />
                <span>Store Status &amp; Members</span>
              </Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Shop Notifications</CardTitle>
            <CardDescription>Governance and account alerts for this shop.</CardDescription>
          </CardHeader>
          <CardContent>
            {recentNotifications.length === 0 ? (
              <p className="text-sm text-muted-foreground">No shop notifications yet.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {recentNotifications.map((note) => (
                  <li
                    key={note.id}
                    className="rounded-lg border border-border bg-surface-elevated p-3"
                  >
                    <p className="font-medium">{note.title}</p>
                    <p className="text-xs text-muted-foreground">{note.body}</p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
