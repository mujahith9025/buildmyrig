"use client";

import Link from "next/link";
import { Activity, BarChart3, Clock, Download, Hourglass, Info, TrendingUp } from "lucide-react";
import { useCallback, useState } from "react";
import { StatusBadge } from "@/components/shared/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { REPORT_DATE_RANGES } from "@/lib/validation/follow-up";
import { SHOP_ENQUIRY_STATUS_OPTIONS } from "@/lib/validation/shop-enquiry";
import type { ShopAnalyticsDto } from "@/services/shop-reports.service";
import type { EnquiryStatus } from "@/types/database.types";

const RANGE_LABELS: Record<(typeof REPORT_DATE_RANGES)[number], string> = {
  ALL: "All Time",
  TODAY: "Today",
  LAST_7_DAYS: "Last 7 Days",
  LAST_30_DAYS: "Last 30 Days",
  CURRENT_MONTH: "Current Month",
  CUSTOM: "Custom Range",
};

export function ShopReportsClient({ initialReport }: { initialReport: ShopAnalyticsDto }) {
  const [report, setReport] = useState<ShopAnalyticsDto>(initialReport);
  const [range, setRange] = useState<string>(initialReport.window.range);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const buildQueryParams = useCallback(
    (overrides?: { range?: string; fromDate?: string; toDate?: string; status?: string }) => {
      const params = new URLSearchParams();
      const r = overrides?.range ?? range;
      const fd = overrides?.fromDate ?? fromDate;
      const td = overrides?.toDate ?? toDate;
      const st = overrides?.status ?? statusFilter;
      params.set("range", r);
      if (r === "CUSTOM" && fd && td) {
        params.set("fromDate", fd);
        params.set("toDate", td);
      }
      if (st !== "ALL") params.set("status", st);
      return params;
    },
    [range, fromDate, toDate, statusFilter],
  );

  async function refreshReport(overrides?: {
    range?: string;
    fromDate?: string;
    toDate?: string;
    status?: string;
  }) {
    setLoading(true);
    setErrorMsg(null);
    try {
      const params = buildQueryParams(overrides);
      const res = await fetch(`/api/v1/shop/reports?${params.toString()}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: ShopAnalyticsDto;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        setErrorMsg(json.error?.message ?? "Unable to load shop reports.");
        return;
      }
      setReport(json.data);
    } catch {
      setErrorMsg("Network error while calculating shop report.");
    } finally {
      setLoading(false);
    }
  }

  const exportUrl = `/api/v1/shop/reports/export?${buildQueryParams().toString()}`;

  const statusBars: Array<{ status: EnquiryStatus; label: string; count: number }> = [
    { status: "NEW", label: "New", count: report.counts.newCount },
    {
      status: "WHATSAPP_INITIATED",
      label: "WhatsApp Initiated",
      count: report.counts.whatsappInitiatedCount,
    },
    { status: "CONTACTED", label: "Contacted", count: report.counts.contactedCount },
    {
      status: "UNDER_DISCUSSION",
      label: "Under Discussion",
      count: report.counts.underDiscussionCount,
    },
    {
      status: "QUOTATION_SHARED",
      label: "Quotation Shared",
      count: report.counts.quotationSharedCount,
    },
    { status: "CONFIRMED", label: "Confirmed", count: report.counts.confirmedCount },
    { status: "COMPLETED", label: "Completed", count: report.counts.completedCount },
    { status: "CANCELLED", label: "Cancelled", count: report.counts.cancelledCount },
  ];

  const maxStatusCount = Math.max(1, ...statusBars.map((b) => b.count));

  return (
    <div className="space-y-6 pb-10">
      <section className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            Enquiry Performance &amp; Reports
          </h1>
          <p className="text-xs text-muted-foreground sm:text-sm">
            {report.window.basisDescription} Exports exclude personal phone/email PII and exclude
            prices.
          </p>
        </div>

        <Button asChild className="min-h-11 shrink-0">
          <a href={exportUrl} download>
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Export Privacy-Safe CSV</span>
          </a>
        </Button>
      </section>

      {/* Date & Status Filter Bar */}
      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:flex-wrap sm:items-end">
          <div className="space-y-1">
            <label htmlFor="report-range" className="text-xs font-medium text-muted-foreground">
              Date Range
            </label>
            <select
              id="report-range"
              value={range}
              onChange={(e) => {
                const next = e.target.value;
                setRange(next);
                if (next !== "CUSTOM") {
                  void refreshReport({ range: next });
                }
              }}
              className="min-h-11 rounded-lg border border-input bg-surface px-3 text-xs text-foreground"
            >
              {REPORT_DATE_RANGES.map((r) => (
                <option key={r} value={r}>
                  {RANGE_LABELS[r]}
                </option>
              ))}
            </select>
          </div>

          {range === "CUSTOM" ? (
            <>
              <div className="space-y-1">
                <label htmlFor="report-from" className="text-xs font-medium text-muted-foreground">
                  From
                </label>
                <Input
                  id="report-from"
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="min-h-11 text-xs"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="report-to" className="text-xs font-medium text-muted-foreground">
                  To
                </label>
                <Input
                  id="report-to"
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="min-h-11 text-xs"
                />
              </div>
            </>
          ) : null}

          <div className="space-y-1">
            <label htmlFor="report-status" className="text-xs font-medium text-muted-foreground">
              Status Filter
            </label>
            <select
              id="report-status"
              value={statusFilter}
              onChange={(e) => {
                const next = e.target.value;
                setStatusFilter(next);
                if (range !== "CUSTOM" || (fromDate && toDate)) {
                  void refreshReport({ status: next });
                }
              }}
              className="min-h-11 rounded-lg border border-input bg-surface px-3 text-xs text-foreground"
            >
              <option value="ALL">All Statuses</option>
              {SHOP_ENQUIRY_STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {st.replace(/_/g, " ")}
                </option>
              ))}
            </select>
          </div>

          {range === "CUSTOM" ? (
            <Button
              type="button"
              loading={loading}
              disabled={!fromDate || !toDate}
              onClick={() => void refreshReport()}
              className="min-h-11"
            >
              Apply Custom Range
            </Button>
          ) : null}
        </CardContent>
      </Card>

      {errorMsg ? (
        <Alert variant="error">
          <AlertTitle>Report Error</AlertTitle>
          <AlertDescription className="text-xs">{errorMsg}</AlertDescription>
        </Alert>
      ) : null}

      {/* Core KPI Grid */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Total Enquiries</p>
            <p className="mt-1 font-display text-2xl font-bold text-foreground tabular-nums">
              {report.counts.totalEnquiries}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Enquiry Conversion Rate</p>
            <p className="mt-1 font-display text-2xl font-bold text-primary tabular-nums">
              {report.metrics.conversionRatePct !== null
                ? `${report.metrics.conversionRatePct}%`
                : "Unavailable"}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {report.metrics.convertedCount} of {report.metrics.eligibleDenominator} eligible
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Completion / Cancellation</p>
            <p className="mt-1 font-display text-lg font-bold text-foreground tabular-nums">
              {report.metrics.completionRatePct !== null
                ? `${report.metrics.completionRatePct}%`
                : "N/A"}{" "}
              /{" "}
              <span className="text-error">
                {report.metrics.cancellationRatePct !== null
                  ? `${report.metrics.cancellationRatePct}%`
                  : "N/A"}
              </span>
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Completed ({report.counts.completedCount}) &middot; Cancelled (
              {report.counts.cancelledCount})
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Average Response Time</p>
            <p className="mt-1 font-display text-2xl font-bold text-foreground tabular-nums">
              {report.metrics.avgResponseHours !== null
                ? `${report.metrics.avgResponseHours} hrs`
                : "Unavailable"}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {report.metrics.responseSampleSize > 0
                ? `From ${report.metrics.responseSampleSize} recorded contact(s)`
                : "No recorded shop contact timestamps"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Follow-Up Backlog Summary */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs text-muted-foreground">Open Follow-Ups</p>
              <p className="mt-1 font-display text-2xl font-bold text-foreground tabular-nums">
                {report.counts.pendingFollowUps}
              </p>
            </div>
            <Clock className="h-6 w-6 text-primary" aria-hidden="true" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs text-muted-foreground">Overdue Follow-Ups</p>
              <p className="mt-1 font-display text-2xl font-bold text-error tabular-nums">
                {report.counts.overdueFollowUps}
              </p>
            </div>
            <Hourglass className="h-6 w-6 text-error" aria-hidden="true" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs text-muted-foreground">Completed Follow-Ups</p>
              <p className="mt-1 font-display text-2xl font-bold text-success tabular-nums">
                {report.counts.completedFollowUps}
              </p>
            </div>
            <TrendingUp className="h-6 w-6 text-success" aria-hidden="true" />
          </CardContent>
        </Card>
      </div>

      <Alert variant="info">
        <Info className="h-4 w-4" aria-hidden="true" />
        <AlertTitle>Metric Formula Definitions</AlertTitle>
        <AlertDescription className="space-y-1 text-xs">
          <p>Conversion Rate: {report.metrics.definitions.conversionRate}</p>
          <p>Average Response Time: {report.metrics.definitions.averageResponseTime}</p>
        </AlertDescription>
      </Alert>

      {/* Status Distribution + Enquiry Aging */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BarChart3 className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Status Distribution</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            {statusBars.map((row) => (
              <div key={row.status} className="space-y-1">
                <div className="flex items-center justify-between">
                  <StatusBadge status={row.status} />
                  <span className="font-mono font-semibold text-foreground">{row.count}</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-surface-elevated">
                  <div
                    className="h-full rounded-full bg-primary transition-[width]"
                    style={{ width: `${Math.round((row.count / maxStatusCount) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Hourglass className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Active Enquiry Aging</span>
            </CardTitle>
            <CardDescription>
              Groups active non-completed, non-cancelled enquiries by age since creation without
              auto-cancelling them.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-2.5">
              {report.agingBuckets.map((bucket) => (
                <div
                  key={bucket.key}
                  className="rounded-xl border border-border bg-surface-elevated p-3"
                >
                  <p className="text-muted-foreground">{bucket.label}</p>
                  <p className="mt-1 font-display text-xl font-bold text-foreground tabular-nums">
                    {bucket.count}
                  </p>
                </div>
              ))}
            </div>

            {report.stalledEnquiries.length > 0 ? (
              <div className="space-y-2 border-t border-border pt-3">
                <p className="font-semibold text-foreground">Enquiries Over 3 Days Active</p>
                {report.stalledEnquiries.slice(0, 5).map((st) => (
                  <div
                    key={st.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface p-2"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`/shop/enquiries/${st.id}`}
                        className="font-mono font-semibold text-primary hover:underline"
                      >
                        {st.enquiryNo}
                      </Link>
                      <p className="truncate text-[11px] text-muted-foreground">{st.buildName}</p>
                    </div>
                    <Badge variant={st.ageDays > 7 ? "error" : "warning"}>{st.ageDays} days</Badge>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-muted-foreground">No active enquiries older than 3 days.</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Monthly Trends & Activity Visibility Summary */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Monthly Enquiry Trends</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {report.monthlyTrends.length === 0 ? (
              <p className="text-muted-foreground">No enquiry records in selected date window.</p>
            ) : (
              report.monthlyTrends.map((m) => (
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

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Activity className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Recorded Communication &amp; Activity Summary</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {report.activitySummary.length === 0 ? (
              <p className="text-muted-foreground">No recorded activity events in window.</p>
            ) : (
              report.activitySummary.map((act) => (
                <div
                  key={act.activityType}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface-elevated px-3 py-2"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] font-semibold text-foreground">
                      {act.activityType}
                    </span>
                    <Badge
                      variant={act.visibilityLevel === "CUSTOMER_VISIBLE" ? "info" : "neutral"}
                      className="text-[10px]"
                    >
                      {act.visibilityLevel === "CUSTOMER_VISIBLE" ? "Customer-visible" : "Internal"}
                    </Badge>
                  </div>
                  <span className="font-mono font-bold text-foreground">{act.count}</span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
