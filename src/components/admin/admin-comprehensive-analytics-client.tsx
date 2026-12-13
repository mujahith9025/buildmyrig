"use client";

import {
  Activity,
  BarChart3,
  Cpu,
  Download,
  Hourglass,
  Info,
  RefreshCw,
  Store,
  TrendingUp,
  Users,
} from "lucide-react";
import { useCallback, useState } from "react";
import { StatusBadge } from "@/components/shared/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  ADMIN_ANALYTICS_DATE_RANGES,
  ADMIN_DATE_RANGE_LABELS,
  ADMIN_EXPORT_LABELS,
  ADMIN_EXPORT_TYPES,
  type AdminExportType,
} from "@/lib/validation/admin-analytics";
import type { AdminComprehensiveAnalyticsDto } from "@/services/admin-analytics.service";

type AnalyticsSectionTab = "overview" | "shops" | "customers" | "enquiries" | "activity";

export function AdminComprehensiveAnalyticsClient({
  initialData,
  defaultTab = "overview",
}: {
  initialData: AdminComprehensiveAnalyticsDto;
  defaultTab?: AnalyticsSectionTab;
}) {
  const [data, setData] = useState<AdminComprehensiveAnalyticsDto>(initialData);
  const [activeTab, setActiveTab] = useState<AnalyticsSectionTab>(defaultTab);
  const [range, setRange] = useState<string>(initialData.window.range);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [approvalFilter, setApprovalFilter] = useState("ALL");
  const [activityFilter, setActivityFilter] = useState("ALL");
  const [hasEnquiriesFilter, setHasEnquiriesFilter] = useState("ALL");
  const [cityFilter, setCityFilter] = useState("");
  const [shopSearch, setShopSearch] = useState("");
  const [exportType, setExportType] = useState<AdminExportType>("PLATFORM_OVERVIEW");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const buildParams = useCallback(
    (overrides?: {
      range?: string;
      fromDate?: string;
      toDate?: string;
      approval?: string;
      activityState?: string;
      hasEnquiries?: string;
      city?: string;
      q?: string;
      refresh?: boolean;
    }) => {
      const p = new URLSearchParams();
      const r = overrides?.range ?? range;
      const fd = overrides?.fromDate ?? fromDate;
      const td = overrides?.toDate ?? toDate;
      const ap = overrides?.approval ?? approvalFilter;
      const act = overrides?.activityState ?? activityFilter;
      const he = overrides?.hasEnquiries ?? hasEnquiriesFilter;
      const ct = overrides?.city ?? cityFilter;
      const sq = overrides?.q ?? shopSearch;

      p.set("range", r);
      if (r === "CUSTOM" && fd && td) {
        p.set("fromDate", fd);
        p.set("toDate", td);
      }
      if (ap !== "ALL") p.set("approval", ap);
      if (act !== "ALL") p.set("activityState", act);
      if (he !== "ALL") p.set("hasEnquiries", he);
      if (ct) p.set("city", ct);
      if (sq.trim()) p.set("q", sq.trim());
      if (overrides?.refresh) p.set("refresh", "1");
      return p;
    },
    [
      range,
      fromDate,
      toDate,
      approvalFilter,
      activityFilter,
      hasEnquiriesFilter,
      cityFilter,
      shopSearch,
    ],
  );

  async function refreshAnalytics(overrides?: Parameters<typeof buildParams>[0]) {
    setLoading(true);
    setErrorMsg(null);
    try {
      const params = buildParams(overrides);
      const res = await fetch(`/api/v1/admin/analytics/comprehensive?${params.toString()}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: AdminComprehensiveAnalyticsDto;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        setErrorMsg(json.error?.message ?? "Unable to load Super Admin analytics.");
        return;
      }
      setData(json.data);
    } catch {
      setErrorMsg("Network error while loading platform analytics.");
    } finally {
      setLoading(false);
    }
  }

  const exportParams = buildParams();
  exportParams.set("type", exportType);
  const exportHref = `/api/v1/admin/analytics/export?${exportParams.toString()}`;

  const tabs: Array<{ id: AnalyticsSectionTab; label: string }> = [
    { id: "overview", label: "Platform Trends" },
    { id: "shops", label: "Shop Performance" },
    { id: "customers", label: "Customer Analytics" },
    { id: "enquiries", label: "Enquiry Analytics" },
    { id: "activity", label: "Activity Feed" },
  ];

  const maxStatus = Math.max(1, ...data.enquiryAnalytics.byStatus.map((s) => s.count));

  return (
    <div className="space-y-6 pb-10">
      <section className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            Super Admin Platform Analytics &amp; Reports
          </h1>
          <p className="text-xs text-muted-foreground sm:text-sm">
            {data.window.basisDescription} Excludes customer PII, passwords, secrets, and shop
            private financials.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            loading={loading}
            onClick={() => void refreshAnalytics({ refresh: true })}
            className="min-h-11"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Refresh Live</span>
          </Button>
        </div>
      </section>

      {/* Date Filter + CSV Export Bar */}
      <Card>
        <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex flex-wrap items-end gap-2.5">
            <div className="space-y-1">
              <label
                htmlFor="admin-range-select"
                className="text-xs font-medium text-muted-foreground"
              >
                Date Filter (UTC)
              </label>
              <select
                id="admin-range-select"
                value={range}
                onChange={(e) => {
                  const next = e.target.value;
                  setRange(next);
                  if (next !== "CUSTOM") {
                    void refreshAnalytics({ range: next });
                  }
                }}
                className="min-h-11 rounded-lg border border-input bg-surface px-3 text-xs text-foreground"
              >
                {ADMIN_ANALYTICS_DATE_RANGES.map((r) => (
                  <option key={r} value={r}>
                    {ADMIN_DATE_RANGE_LABELS[r]}
                  </option>
                ))}
              </select>
            </div>

            {range === "CUSTOM" ? (
              <>
                <div className="space-y-1">
                  <label htmlFor="admin-from-date" className="text-xs text-muted-foreground">
                    From
                  </label>
                  <Input
                    id="admin-from-date"
                    type="date"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                    className="min-h-11 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="admin-to-date" className="text-xs text-muted-foreground">
                    To
                  </label>
                  <Input
                    id="admin-to-date"
                    type="date"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                    className="min-h-11 text-xs"
                  />
                </div>
                <Button
                  type="button"
                  disabled={!fromDate || !toDate}
                  loading={loading}
                  onClick={() => void refreshAnalytics()}
                  className="min-h-11"
                >
                  Apply
                </Button>
              </>
            ) : null}
          </div>

          <div className="flex flex-wrap items-end gap-2">
            <div className="space-y-1">
              <label
                htmlFor="admin-export-select"
                className="text-xs font-medium text-muted-foreground"
              >
                Export Report (CSV)
              </label>
              <select
                id="admin-export-select"
                value={exportType}
                onChange={(e) => setExportType(e.target.value as AdminExportType)}
                className="min-h-11 rounded-lg border border-input bg-surface px-3 text-xs text-foreground"
              >
                {ADMIN_EXPORT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {ADMIN_EXPORT_LABELS[t]}
                  </option>
                ))}
              </select>
            </div>
            <Button variant="primary" asChild className="min-h-11">
              <a href={exportHref} download>
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Download CSV</span>
              </a>
            </Button>
          </div>
        </CardContent>
      </Card>

      {errorMsg ? (
        <Alert variant="error">
          <AlertTitle>Analytics Error</AlertTitle>
          <AlertDescription className="text-xs">{errorMsg}</AlertDescription>
        </Alert>
      ) : null}

      {/* Section Tabs */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <Button
            key={tab.id}
            type="button"
            size="sm"
            variant={activeTab === tab.id ? "primary" : "outline"}
            onClick={() => setActiveTab(tab.id)}
            className="min-h-10"
          >
            {tab.label}
          </Button>
        ))}
      </div>

      {/* 1. PLATFORM TRENDS & CATALOGUE OVERVIEW */}
      {activeTab === "overview" ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Total Customers (New in Window)</p>
                <p className="mt-1 font-display text-2xl font-bold tabular-nums">
                  {data.customerAnalytics.totalRegistered}{" "}
                  <span className="text-sm font-normal text-primary">
                    (+{data.customerAnalytics.newRegistrationsInWindow})
                  </span>
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Approved / Total Shops</p>
                <p className="mt-1 font-display text-2xl font-bold tabular-nums">
                  {data.overview.platformStats.approvedShops} /{" "}
                  {data.overview.platformStats.totalShops}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Master Catalogue &amp; Inventory</p>
                <p className="mt-1 font-display text-2xl font-bold tabular-nums">
                  {data.catalogueStats.totalComponents} parts
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {data.catalogueStats.availableInventoryMappings} active shop listings &middot;{" "}
                  {data.catalogueStats.lowStockShopListings} low stock &middot;{" "}
                  {data.catalogueStats.outOfStockShopListings} out of stock
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {data.catalogueStats.totalAvailableUnits} avail units (
                  {data.catalogueStats.totalReservedUnits} reserved)
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Saved Builds &amp; Enquiries</p>
                <p className="mt-1 font-display text-2xl font-bold tabular-nums">
                  {data.overview.platformStats.totalSavedBuilds} /{" "}
                  {data.overview.platformStats.totalEnquiries}
                </p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <TrendingUp className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>
                  Platform Registration, Build, Catalogue &amp; Enquiry Trends (by{" "}
                  {data.timeSeriesGranularity})
                </span>
              </CardTitle>
              <CardDescription>
                Real aggregated daily/monthly activity across customer signups, shop approvals,
                builds, catalogue additions, shop inventory updates, and enquiries.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {data.timeSeries.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No platform activity recorded during the selected UTC window.
                </p>
              ) : (
                <div className="space-y-2 text-xs">
                  {data.timeSeries.map((pt) => (
                    <div
                      key={pt.period}
                      className="flex flex-col gap-2 rounded-xl border border-border bg-surface-elevated p-3 lg:flex-row lg:items-center lg:justify-between"
                    >
                      <span className="font-mono font-bold text-foreground">{pt.period}</span>
                      <div className="flex flex-wrap gap-2">
                        <Badge variant="neutral">Customers +{pt.customersRegistered}</Badge>
                        <Badge variant="neutral">Shops +{pt.shopsRegistered}</Badge>
                        <Badge variant="info">Approved +{pt.shopsApproved}</Badge>
                        <Badge variant="neutral">Builds +{pt.pcBuildsCreated}</Badge>
                        <Badge variant="primary">Enquiries +{pt.enquiriesCreated}</Badge>
                        <Badge variant="success">
                          Converted {pt.enquiriesConfirmedOrCompleted}
                        </Badge>
                        <Badge variant="neutral">Catalogue +{pt.componentsAdded}</Badge>
                        <Badge variant="neutral">Stock Updates {pt.inventoryUpdates}</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* 2. SHOP PERFORMANCE ANALYTICS */}
      {activeTab === "shops" ? (
        <div className="space-y-4">
          <Card>
            <CardContent className="grid grid-cols-1 gap-2.5 p-4 sm:grid-cols-2 lg:grid-cols-5">
              <Input
                aria-label="Search shop name or city"
                value={shopSearch}
                onChange={(e) => {
                  setShopSearch(e.target.value);
                  void refreshAnalytics({ q: e.target.value });
                }}
                placeholder="Search shop name..."
                className="min-h-11 text-xs"
              />
              <select
                aria-label="Filter shops by approval status"
                value={approvalFilter}
                onChange={(e) => {
                  setApprovalFilter(e.target.value);
                  void refreshAnalytics({ approval: e.target.value });
                }}
                className="min-h-11 rounded-lg border border-input bg-surface px-3 text-xs text-foreground"
              >
                <option value="ALL">All Approvals</option>
                <option value="APPROVED">Approved</option>
                <option value="PENDING_APPROVAL">Pending Approval</option>
                <option value="SUSPENDED">Suspended</option>
                <option value="REJECTED">Rejected</option>
              </select>
              <select
                aria-label="Filter shops by active state"
                value={activityFilter}
                onChange={(e) => {
                  setActivityFilter(e.target.value);
                  void refreshAnalytics({ activityState: e.target.value });
                }}
                className="min-h-11 rounded-lg border border-input bg-surface px-3 text-xs text-foreground"
              >
                <option value="ALL">Active &amp; Inactive</option>
                <option value="ACTIVE">Storefront Active</option>
                <option value="INACTIVE">Storefront Inactive</option>
              </select>
              <select
                aria-label="Filter shops by city"
                value={cityFilter}
                onChange={(e) => {
                  setCityFilter(e.target.value);
                  void refreshAnalytics({ city: e.target.value });
                }}
                className="min-h-11 rounded-lg border border-input bg-surface px-3 text-xs text-foreground"
              >
                <option value="">All Cities</option>
                {data.availableCities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter shops by enquiry activity"
                value={hasEnquiriesFilter}
                onChange={(e) => {
                  setHasEnquiriesFilter(e.target.value);
                  void refreshAnalytics({ hasEnquiries: e.target.value });
                }}
                className="min-h-11 rounded-lg border border-input bg-surface px-3 text-xs text-foreground"
              >
                <option value="ALL">All Enquiry Volume</option>
                <option value="WITH_ENQUIRIES">With Enquiries (&gt;0)</option>
                <option value="WITHOUT_ENQUIRIES">No Enquiries (0)</option>
              </select>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Store className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>Shop Operational Performance ({data.shopPerformance.length} shops)</span>
              </CardTitle>
              <CardDescription>
                Conversion rate measures (Confirmed + Completed) / Total enquiries in window — high
                volume alone is not treated as conversion success.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              {data.shopPerformance.length === 0 ? (
                <p className="text-muted-foreground">No shops match the current filters.</p>
              ) : (
                data.shopPerformance.map((sp) => (
                  <div
                    key={sp.shopId}
                    className="space-y-2 rounded-xl border border-border bg-surface-elevated p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-foreground">{sp.shopName}</span>
                        <StatusBadge status={sp.approvalStatus} />
                        <Badge variant={sp.isActive ? "success" : "warning"}>
                          {sp.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </div>
                      <span className="text-[11px] text-muted-foreground">
                        {sp.city}, {sp.state} &middot; Registered{" "}
                        {new Date(sp.registrationDate).toLocaleDateString()}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Badge variant="neutral">Total Enq: {sp.totalEnquiries}</Badge>
                      <Badge variant="neutral">New: {sp.newCount}</Badge>
                      <Badge variant="info">Contacted+: {sp.contactedCount}</Badge>
                      <Badge variant="primary">Confirmed: {sp.confirmedCount}</Badge>
                      <Badge variant="success">Completed: {sp.completedCount}</Badge>
                      <Badge variant="error">Cancelled: {sp.cancelledCount}</Badge>
                      <Badge variant="primary">
                        Conversion:{" "}
                        {sp.conversionRatePct !== null ? `${sp.conversionRatePct}%` : "N/A"}
                      </Badge>
                      <Badge variant="neutral">
                        Follow-Up Comp:{" "}
                        {sp.followUpCompletionPct !== null
                          ? `${sp.followUpCompletionPct}% (${sp.followUpCompleted}/${sp.followUpTotal})`
                          : "No follow-ups"}
                      </Badge>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* 3. CUSTOMER AGGREGATE ANALYTICS (NO PII) */}
      {activeTab === "customers" ? (
        <div className="space-y-4">
          <Alert variant="info">
            <Info className="h-4 w-4" aria-hidden="true" />
            <AlertTitle>Customer Privacy Protection Active</AlertTitle>
            <AlertDescription className="text-xs">
              Customer analytics display aggregate counts and city summaries only. Personal phone
              numbers, email addresses, and street addresses are excluded.
            </AlertDescription>
          </Alert>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Total Registered Customers</p>
                <p className="mt-1 font-display text-2xl font-bold">
                  {data.customerAnalytics.totalRegistered}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">New Registrations (Window)</p>
                <p className="mt-1 font-display text-2xl font-bold text-primary">
                  {data.customerAnalytics.newRegistrationsInWindow}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Active Customers</p>
                <p className="mt-1 font-display text-2xl font-bold text-success">
                  {data.customerAnalytics.activeCustomers}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">With Saved Builds</p>
                <p className="mt-1 font-display text-2xl font-bold">
                  {data.customerAnalytics.customersWithSavedBuilds}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Submitted Enquiries</p>
                <p className="mt-1 font-display text-2xl font-bold">
                  {data.customerAnalytics.customersWithEnquiries}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">With Completed Enquiries</p>
                <p className="mt-1 font-display text-2xl font-bold text-success">
                  {data.customerAnalytics.customersWithCompletedEnquiries}
                </p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Users className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>Aggregate Distribution by City</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4 text-xs">
              {data.customerAnalytics.topCities.map((c) => (
                <div
                  key={c.city}
                  className="flex items-center justify-between rounded-lg border border-border bg-surface-elevated px-3 py-2"
                >
                  <span className="font-medium text-foreground">{c.city}</span>
                  <span className="font-mono font-bold text-primary">{c.customerCount}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* 4. ADVANCED ENQUIRY ANALYTICS */}
      {activeTab === "enquiries" ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Enquiries in Window</p>
                <p className="mt-1 font-display text-2xl font-bold">
                  {data.enquiryAnalytics.totalInWindow}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Conversion Rate</p>
                <p className="mt-1 font-display text-2xl font-bold text-primary">
                  {data.enquiryAnalytics.conversionRatePct !== null
                    ? `${data.enquiryAnalytics.conversionRatePct}%`
                    : "Unavailable"}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Completion / Cancellation</p>
                <p className="mt-1 font-display text-lg font-bold">
                  {data.enquiryAnalytics.completionRatePct !== null
                    ? `${data.enquiryAnalytics.completionRatePct}%`
                    : "N/A"}{" "}
                  /{" "}
                  <span className="text-error">
                    {data.enquiryAnalytics.cancellationRatePct !== null
                      ? `${data.enquiryAnalytics.cancellationRatePct}%`
                      : "N/A"}
                  </span>
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Follow-Up Completion</p>
                <p className="mt-1 font-display text-2xl font-bold text-success">
                  {data.enquiryAnalytics.followUpCompletionPct !== null
                    ? `${data.enquiryAnalytics.followUpCompletionPct}%`
                    : "Unavailable"}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Avg First-Response Time</p>
                <p className="mt-1 font-display text-2xl font-bold">
                  {data.enquiryAnalytics.avgResponseHours !== null
                    ? `${data.enquiryAnalytics.avgResponseHours}h`
                    : "Unavailable"}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Sample: {data.enquiryAnalytics.responseSampleSize}
                </p>
              </CardContent>
            </Card>
          </div>

          <Alert variant="info">
            <Info className="h-4 w-4" aria-hidden="true" />
            <AlertTitle>Platform Metric Definitions</AlertTitle>
            <AlertDescription className="space-y-1 text-xs">
              <p>Timezone: {data.enquiryAnalytics.definitions.timezone}</p>
              <p>Conversion Rate: {data.enquiryAnalytics.definitions.conversionRate}</p>
              <p>Average Response Time: {data.enquiryAnalytics.definitions.averageResponseTime}</p>
            </AlertDescription>
          </Alert>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <BarChart3 className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span>By Status</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                {data.enquiryAnalytics.byStatus.map((s) => (
                  <div key={s.status} className="space-y-1">
                    <div className="flex items-center justify-between">
                      <StatusBadge status={s.status} />
                      <span className="font-mono font-bold">{s.count}</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-elevated">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${Math.round((s.count / maxStatus) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Cpu className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span>By PC Purpose</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                {data.enquiryAnalytics.byPurpose.length === 0 ? (
                  <p className="text-muted-foreground">No enquiry purposes recorded.</p>
                ) : (
                  data.enquiryAnalytics.byPurpose.map((p) => (
                    <div
                      key={p.purpose}
                      className="flex items-center justify-between rounded-lg border border-border bg-surface-elevated px-3 py-2"
                    >
                      <span className="font-medium text-foreground">{p.label}</span>
                      <span className="font-mono font-bold text-primary">{p.count}</span>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Hourglass className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span>Active Enquiry Aging</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-2.5 text-xs">
                {data.enquiryAnalytics.agingBuckets.map((b) => (
                  <div
                    key={b.key}
                    className="rounded-xl border border-border bg-surface-elevated p-3"
                  >
                    <p className="text-muted-foreground">{b.label}</p>
                    <p className="mt-1 font-display text-xl font-bold">{b.count}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      ) : null}

      {/* 5. PLATFORM ACTIVITY FEED */}
      {activeTab === "activity" ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Activity className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Real-Time Platform Activity Feed ({data.activityFeed.length})</span>
            </CardTitle>
            <CardDescription>
              Unified timeline of shop registrations, approvals, enquiries, and administrative
              governance events.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            {data.activityFeed.length === 0 ? (
              <p className="text-muted-foreground">No platform activity recorded yet.</p>
            ) : (
              data.activityFeed.map((ev) => (
                <div
                  key={ev.id}
                  className="flex flex-col gap-1.5 rounded-xl border border-border bg-surface-elevated p-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="neutral" className="font-mono text-[10px]">
                        {ev.eventType}
                      </Badge>
                      <Badge variant="info" className="text-[10px]">
                        {ev.actorLabel}
                      </Badge>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {ev.relatedRecord}
                      </span>
                    </div>
                    <p className="text-foreground">{ev.description}</p>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                    {new Date(ev.timestamp).toLocaleString()}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
