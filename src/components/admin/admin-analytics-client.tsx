"use client";

import { BarChart3, Clock, Inbox, Store, TrendingUp } from "lucide-react";
import { useState } from "react";
import { StatusBadge } from "@/components/shared/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { REPORT_DATE_RANGES } from "@/lib/validation/follow-up";
import type { AdminPlatformEnquiryAnalyticsDto } from "@/services/admin.service";

export function AdminAnalyticsClient({
  initialData,
  mode = "analytics",
}: {
  initialData: AdminPlatformEnquiryAnalyticsDto;
  mode?: "analytics" | "enquiries";
}) {
  const [data, setData] = useState<AdminPlatformEnquiryAnalyticsDto>(initialData);
  const [range, setRange] = useState<string>(initialData.window.range);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleRangeChange(nextRange: string) {
    setRange(nextRange);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/v1/admin/analytics?range=${nextRange}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: AdminPlatformEnquiryAnalyticsDto;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        setErrorMsg(json.error?.message ?? "Unable to refresh platform analytics.");
        return;
      }
      setData(json.data);
    } catch {
      setErrorMsg("Network issue while fetching platform analytics.");
    }
  }

  return (
    <div className="space-y-6 pb-10">
      <section className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            {mode === "enquiries"
              ? "Platform Enquiry Monitoring"
              : "Platform Analytics & Shop Performance"}
          </h1>
          <p className="text-xs text-muted-foreground sm:text-sm">
            {data.window.basisDescription} Strictly excludes private internal shop notes and
            commercial margins.
          </p>
        </div>

        <select
          aria-label="Platform analytics date range"
          value={range}
          onChange={(e) => void handleRangeChange(e.target.value)}
          className="min-h-11 rounded-lg border border-input bg-surface px-3 text-xs text-foreground"
        >
          {REPORT_DATE_RANGES.filter((r) => r !== "CUSTOM").map((r) => (
            <option key={r} value={r}>
              {r.replace(/_/g, " ")}
            </option>
          ))}
        </select>
      </section>

      {errorMsg ? (
        <Alert variant="error">
          <AlertTitle>Analytics Error</AlertTitle>
          <AlertDescription className="text-xs">{errorMsg}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Total Platform Enquiries</p>
            <p className="mt-1 font-display text-2xl font-bold text-foreground tabular-nums">
              {data.platformTotals.totalEnquiries}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Platform Conversion Rate</p>
            <p className="mt-1 font-display text-2xl font-bold text-primary tabular-nums">
              {data.platformTotals.conversionRatePct !== null
                ? `${data.platformTotals.conversionRatePct}%`
                : "Unavailable"}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {data.platformTotals.confirmedOrCompletedCount} confirmed / completed
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Pending / Overdue Follow-Ups</p>
            <p className="mt-1 font-display text-2xl font-bold text-foreground tabular-nums">
              {data.platformTotals.totalPendingFollowUps} /{" "}
              <span className="text-error">{data.platformTotals.totalOverdueFollowUps}</span>
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Active Shops Receiving Enquiries</p>
            <p className="mt-1 font-display text-2xl font-bold text-success tabular-nums">
              {data.platformTotals.activeShopsWithEnquiries}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BarChart3 className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Platform Status Distribution</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            {data.statusDistribution.map((s) => (
              <div
                key={s.status}
                className="flex items-center justify-between rounded-lg border border-border bg-surface-elevated px-3 py-2"
              >
                <StatusBadge status={s.status} />
                <span className="font-mono font-bold text-foreground">{s.count}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <TrendingUp className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Platform Monthly Trends</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {data.monthlyTrends.length === 0 ? (
              <p className="text-muted-foreground">No enquiry records in selected window.</p>
            ) : (
              data.monthlyTrends.map((m) => (
                <div
                  key={m.month}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface-elevated px-3 py-2"
                >
                  <span className="font-mono font-semibold text-foreground">{m.month}</span>
                  <div className="flex flex-wrap gap-3 text-muted-foreground">
                    <span>Total: {m.totalEnquiries}</span>
                    <span className="text-success">Converted: {m.confirmedOrCompletedCount}</span>
                    <span className="text-error">Cancelled: {m.cancelledCount}</span>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Store className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Enquiries &amp; Follow-Ups by Shop</span>
          </CardTitle>
          <CardDescription>
            Authorized Super Admin overview across approved and registered BuildMyRig shops.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2.5 text-xs">
          {data.shopPerformance.length === 0 ? (
            <p className="text-muted-foreground">No registered shops found.</p>
          ) : (
            data.shopPerformance.map((sp) => (
              <div
                key={sp.shopId}
                className="flex flex-col gap-2 rounded-xl border border-border bg-surface-elevated p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-foreground">{sp.shopName}</span>
                    <StatusBadge status={sp.approvalStatus} />
                  </div>
                  <p className="text-muted-foreground">{sp.city}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Badge variant="neutral">Enquiries: {sp.totalEnquiries}</Badge>
                  <Badge variant="success">Converted: {sp.confirmedOrCompletedCount}</Badge>
                  <Badge variant="info">Pending Follow-Ups: {sp.pendingFollowUps}</Badge>
                  {sp.overdueFollowUps > 0 ? (
                    <Badge variant="error">Overdue: {sp.overdueFollowUps}</Badge>
                  ) : null}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Inbox className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Recent Platform Enquiries ({data.recentEnquiries.length})</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-xs">
          {data.recentEnquiries.length === 0 ? (
            <p className="text-muted-foreground">No enquiries submitted yet.</p>
          ) : (
            data.recentEnquiries.map((enq) => (
              <div
                key={enq.id}
                className="flex flex-col gap-2 rounded-xl border border-border bg-surface-elevated p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-primary">{enq.enquiryNo}</span>
                    <StatusBadge status={enq.status} />
                  </div>
                  <p className="text-foreground">
                    {enq.buildName} &middot; {enq.shopName}
                  </p>
                </div>
                <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                  <Clock className="h-3 w-3" aria-hidden="true" />
                  {new Date(enq.createdAt).toLocaleString()}
                </span>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
