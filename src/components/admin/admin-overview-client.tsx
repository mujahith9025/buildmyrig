"use client";

import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Bell,
  CheckCircle2,
  Inbox,
  ShieldAlert,
  Store,
  TrendingUp,
  Users,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { AdminAdvancedOverviewDto } from "@/services/admin-analytics.service";
import type { AdminDashboardOverview } from "@/services/admin.service";

export function AdminOverviewClient({
  initialOverview,
  advancedOverview = null,
}: {
  initialOverview: AdminDashboardOverview;
  advancedOverview?: AdminAdvancedOverviewDto | null;
}) {
  const [notifications, setNotifications] = useState(initialOverview.recentNotifications);

  async function handleMarkRead(notificationId: string) {
    try {
      const res = await fetch("/api/v1/admin/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notificationId }),
      });
      if (res.ok) {
        setNotifications((prev) =>
          prev.map((item) =>
            item.id === notificationId ? { ...item, read_at: new Date().toISOString() } : item,
          ),
        );
      }
    } catch {
      toast.error("Could not mark notification as read.");
    }
  }

  const pStats = advancedOverview?.platformStats;
  const eStats = advancedOverview?.enquiryStats;
  const oStats = advancedOverview?.operationalStats;

  const kpiCards = [
    {
      label: "Total Customers",
      value: pStats?.totalCustomers ?? initialOverview.counts.totalCustomers,
    },
    {
      label: "Active Customers",
      value: pStats?.activeCustomers ?? initialOverview.counts.totalCustomers,
    },
    {
      label: "Registered Shops",
      value: pStats?.totalShops ?? initialOverview.counts.totalShops,
    },
    {
      label: "Approved Shops",
      value: pStats?.approvedShops ?? initialOverview.counts.approvedShops,
    },
    {
      label: "Pending Approvals",
      value: pStats?.pendingShops ?? initialOverview.counts.pendingShops,
    },
    {
      label: "Rejected / Suspended",
      value:
        (pStats?.rejectedShops ?? initialOverview.counts.rejectedShops) +
        (pStats?.suspendedShops ?? initialOverview.counts.suspendedShops),
    },
    {
      label: "Shop Owners",
      value: pStats?.totalShopOwners ?? initialOverview.counts.approvedShops,
    },
    {
      label: "Master Components",
      value: pStats?.totalComponents ?? initialOverview.optionalModules.components.count ?? 0,
    },
    {
      label: "Categories",
      value: pStats?.totalCategories ?? 0,
    },
    {
      label: "Saved PC Builds",
      value: pStats?.totalSavedBuilds ?? 0,
    },
    {
      label: "Submitted Enquiries",
      value: pStats?.totalEnquiries ?? initialOverview.optionalModules.enquiries.count ?? 0,
    },
    {
      label: "Active / Overdue Follow-Ups",
      value: `${oStats?.activeFollowUps ?? 0} / ${oStats?.overdueFollowUps ?? 0}`,
    },
  ];

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            Super Admin Overview
          </h1>
          <p className="text-sm text-muted-foreground">
            Live platform counts, operational health, shop governance queue, and recent security
            events.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild className="min-h-11">
            <Link href="/admin/shops?status=PENDING_APPROVAL">
              Review Pending Shops ({initialOverview.counts.pendingShops})
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
          <Button variant="outline" asChild className="min-h-11">
            <Link href="/admin/analytics">
              <BarChart3 className="h-4 w-4" aria-hidden="true" />
              <span>Full Analytics</span>
            </Link>
          </Button>
        </div>
      </div>

      {!initialOverview.emailProviderConfigured ? (
        <Alert variant="info">
          <AlertTitle>Email Provider Not Configured — In-App &amp; Link Mode</AlertTitle>
          <AlertDescription>
            Notifications and shop owner invitations are saved reliably in PostgreSQL, and
            invitations generate secure copyable links without claiming unverified email delivery.
          </AlertDescription>
        </Alert>
      ) : null}

      {/* Platform & Operational Statistics */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
        {kpiCards.map((card) => (
          <Card key={card.label} className="rounded-2xl transition-colors hover:border-primary/40">
            <CardContent className="p-4">
              <p className="text-xs font-medium text-muted-foreground">{card.label}</p>
              <p className="mt-2 font-display text-2xl font-bold tabular-nums">{card.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Enquiry Pipeline Breakdown + Operational Quick Actions */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Inbox className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>Platform Enquiry Pipeline</span>
              </CardTitle>
              <Link
                href="/admin/enquiries"
                className="rounded-xs text-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Open Monitor
              </Link>
            </div>
            <CardDescription>
              Real-time status breakdown across all platform enquiries.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-4">
            <div className="rounded-lg border border-border bg-surface-elevated p-2.5">
              <p className="text-muted-foreground">New</p>
              <p className="mt-1 font-mono text-lg font-bold">{eStats?.newCount ?? 0}</p>
            </div>
            <div className="rounded-lg border border-border bg-surface-elevated p-2.5">
              <p className="text-muted-foreground">WhatsApp Init.</p>
              <p className="mt-1 font-mono text-lg font-bold">
                {eStats?.whatsappInitiatedCount ?? 0}
              </p>
            </div>
            <div className="rounded-lg border border-border bg-surface-elevated p-2.5">
              <p className="text-muted-foreground">Contacted</p>
              <p className="mt-1 font-mono text-lg font-bold">{eStats?.contactedCount ?? 0}</p>
            </div>
            <div className="rounded-lg border border-border bg-surface-elevated p-2.5">
              <p className="text-muted-foreground">Discussion</p>
              <p className="mt-1 font-mono text-lg font-bold">
                {eStats?.underDiscussionCount ?? 0}
              </p>
            </div>
            <div className="rounded-lg border border-border bg-surface-elevated p-2.5">
              <p className="text-muted-foreground">Quoted</p>
              <p className="mt-1 font-mono text-lg font-bold">
                {eStats?.quotationSharedCount ?? 0}
              </p>
            </div>
            <div className="rounded-lg border border-border bg-surface-elevated p-2.5">
              <p className="text-muted-foreground">Confirmed</p>
              <p className="mt-1 font-mono text-lg font-bold text-primary">
                {eStats?.confirmedCount ?? 0}
              </p>
            </div>
            <div className="rounded-lg border border-border bg-surface-elevated p-2.5">
              <p className="text-muted-foreground">Completed</p>
              <p className="mt-1 font-mono text-lg font-bold text-success">
                {eStats?.completedCount ?? 0}
              </p>
            </div>
            <div className="rounded-lg border border-border bg-surface-elevated p-2.5">
              <p className="text-muted-foreground">Cancelled</p>
              <p className="mt-1 font-mono text-lg font-bold text-error">
                {eStats?.cancelledCount ?? 0}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Quick Governance &amp; Reporting Links</CardTitle>
            <CardDescription>
              Pending invites:{" "}
              <span className="font-mono font-semibold tabular-nums">
                {initialOverview.counts.pendingInvitations}
              </span>{" "}
              &middot; Unread notifications:{" "}
              <span className="font-mono font-semibold tabular-nums">
                {oStats?.unreadAdminNotifications ?? notifications.filter((n) => !n.read_at).length}
              </span>
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Button variant="outline" asChild className="min-h-11 justify-start">
              <Link href="/admin/shops">
                <Store className="h-4 w-4" aria-hidden="true" />
                <span>Shops &amp; Invites</span>
              </Link>
            </Button>
            <Button variant="outline" asChild className="min-h-11 justify-start">
              <Link href="/admin/shop-performance">
                <TrendingUp className="h-4 w-4" aria-hidden="true" />
                <span>Shop Performance</span>
              </Link>
            </Button>
            <Button variant="outline" asChild className="min-h-11 justify-start">
              <Link href="/admin/users">
                <Users className="h-4 w-4" aria-hidden="true" />
                <span>User Accounts</span>
              </Link>
            </Button>
            <Button variant="outline" asChild className="min-h-11 justify-start">
              <Link href="/admin/audit-logs">
                <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                <span>Immutable Audit Logs</span>
              </Link>
            </Button>
            <Button variant="outline" asChild className="min-h-11 justify-start">
              <Link href="/admin/analytics">
                <BarChart3 className="h-4 w-4" aria-hidden="true" />
                <span>Trends &amp; CSV Exports</span>
              </Link>
            </Button>
            <Button variant="outline" asChild className="min-h-11 justify-start">
              <Link href="/admin/shops?status=SUSPENDED">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>Suspended Shops</span>
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Admin Notifications</CardTitle>
              <Bell className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            </div>
            <CardDescription>Recent governance and shop application alerts.</CardDescription>
          </CardHeader>
          <CardContent>
            {notifications.length === 0 ? (
              <p className="text-sm text-muted-foreground">No admin notifications recorded yet.</p>
            ) : (
              <ul className="space-y-2.5">
                {notifications.map((note) => (
                  <li
                    key={note.id}
                    className="flex flex-col gap-2 rounded-lg border border-border bg-surface-elevated p-3 text-sm sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <Badge variant={note.read_at ? "neutral" : "info"}>
                          {note.read_at ? "Read" : "Unread"}
                        </Badge>
                        <span className="font-medium">{note.title}</span>
                      </div>
                      <p className="text-xs text-muted-foreground">{note.body}</p>
                    </div>
                    {!note.read_at ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleMarkRead(note.id)}
                      >
                        Mark Read
                      </Button>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Recent Audit Events</CardTitle>
              <Link
                href="/admin/audit-logs"
                className="text-xs font-medium text-primary hover:underline"
              >
                View All
              </Link>
            </div>
            <CardDescription>Latest recorded administrative actions.</CardDescription>
          </CardHeader>
          <CardContent>
            {initialOverview.recentAuditLogs.length === 0 ? (
              <p className="text-sm text-muted-foreground">No audit events recorded yet.</p>
            ) : (
              <ul className="space-y-2.5">
                {initialOverview.recentAuditLogs.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface-elevated px-3 py-2.5 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-mono text-xs font-semibold text-primary">
                        {entry.action}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {entry.entity_type}{" "}
                        {entry.entity_id ? `(${entry.entity_id.slice(0, 8)}...)` : ""}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-[11px] text-muted-foreground tabular-nums">
                      {new Date(entry.created_at).toLocaleDateString()}
                    </span>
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
