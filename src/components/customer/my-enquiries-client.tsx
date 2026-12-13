"use client";

import Link from "next/link";
import {
  ArrowRight,
  Bell,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cpu,
  MessageSquare,
  RefreshCw,
  Search,
  ShieldAlert,
  Store,
  Zap,
} from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { StatusBadge } from "@/components/shared/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useLiveNotifications } from "@/hooks/use-live-notifications";
import { CUSTOMER_STATUS_LABELS } from "@/lib/enquiry/customer-visibility";
import {
  SHOP_ENQUIRY_DATE_FILTERS,
  SHOP_ENQUIRY_STATUS_OPTIONS,
} from "@/lib/validation/shop-enquiry";
import type { CustomerEnquiryQueryResultDto } from "@/services/enquiry.service";

export function MyEnquiriesClient({
  initialResult,
}: {
  initialResult: CustomerEnquiryQueryResultDto;
}) {
  const [result, setResult] = useState<CustomerEnquiryQueryResultDto>(initialResult);
  const [searchInput, setSearchInput] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [shopFilter, setShopFilter] = useState<string>("ALL");
  const [dateFilter, setDateFilter] = useState<string>("ALL");
  const [sortBy, setSortBy] = useState<string>("newest");
  const [page, setPage] = useState(initialResult.pagination.page);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchFiltered = useCallback(
    async (overrides?: {
      q?: string;
      status?: string;
      shopId?: string;
      dateFilter?: string;
      sort?: string;
      page?: number;
      silent?: boolean;
    }) => {
      if (!overrides?.silent) {
        setLoading(true);
      }
      setErrorMsg(null);
      try {
        const params = new URLSearchParams();
        const nextQ = overrides?.q ?? searchInput;
        const nextStatus = overrides?.status ?? statusFilter;
        const nextShop = overrides?.shopId ?? shopFilter;
        const nextDate = overrides?.dateFilter ?? dateFilter;
        const nextSort = overrides?.sort ?? sortBy;
        const nextPage = overrides?.page ?? page;

        if (nextQ.trim()) params.set("q", nextQ.trim());
        if (nextStatus !== "ALL") params.set("status", nextStatus);
        if (nextShop !== "ALL") params.set("shopId", nextShop);
        if (nextDate !== "ALL") params.set("dateFilter", nextDate);
        if (nextSort !== "newest") params.set("sort", nextSort);
        params.set("page", String(nextPage));

        const res = await fetch(`/api/v1/enquiries?${params.toString()}`, {
          cache: "no-store",
        });
        const json = (await res.json()) as {
          ok: boolean;
          data?: CustomerEnquiryQueryResultDto;
          error?: { message?: string };
        };
        if (!res.ok || !json.ok || !json.data) {
          setErrorMsg(json.error?.message ?? "Unable to load your enquiries.");
          return;
        }
        setResult(json.data);
      } catch {
        setErrorMsg("Network issue while loading enquiries.");
      } finally {
        setLoading(false);
      }
    },
    [searchInput, statusFilter, shopFilter, dateFilter, sortBy, page],
  );

  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { unreadCount, transportMode } = useLiveNotifications({
    pollIntervalMs: 25_000,
    onRemoteUpdate: () => {
      void fetchFiltered({ silent: true });
    },
  });

  function handleResetFilters() {
    setSearchInput("");
    setStatusFilter("ALL");
    setShopFilter("ALL");
    setDateFilter("ALL");
    setSortBy("newest");
    setPage(1);
    void fetchFiltered({
      q: "",
      status: "ALL",
      shopId: "ALL",
      dateFilter: "ALL",
      sort: "newest",
      page: 1,
    });
  }

  const hasFiltersApplied =
    Boolean(searchInput.trim()) ||
    statusFilter !== "ALL" ||
    shopFilter !== "ALL" ||
    dateFilter !== "ALL" ||
    sortBy !== "newest";

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
              My Enquiries &amp; Submitted Configurations
            </h1>
            <Badge variant="info" className="text-[11px]">
              {transportMode === "realtime" ? "Live Updates" : "Auto-Refresh"}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Track your submitted PC build enquiries, shop status updates, and WhatsApp communication
            without exposing pricing.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" asChild className="min-h-11">
            <Link href="/notifications">
              <Bell className="h-4 w-4" aria-hidden="true" />
              <span>Notifications{unreadCount > 0 ? ` (${unreadCount})` : ""}</span>
            </Link>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void fetchFiltered()}
            className="min-h-11"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Refresh</span>
          </Button>
          <Button asChild className="min-h-11 shrink-0">
            <Link href="/builder">
              <span>New PC Build</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </section>

      {/* Filters & Search Bar */}
      <Card>
        <CardContent className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative sm:col-span-2 lg:col-span-2">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              aria-label="Search by enquiry reference, build name, or shop"
              value={searchInput}
              onChange={(e) => {
                const nextVal = e.target.value;
                setSearchInput(nextVal);
                setPage(1);
                if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
                searchTimerRef.current = setTimeout(() => {
                  void fetchFiltered({ q: nextVal, page: 1 });
                }, 250);
              }}
              placeholder="Search reference (BMR-ENQ-...) or build..."
              className="min-h-11 pl-9 text-sm"
            />
          </div>

          <select
            aria-label="Filter by enquiry status"
            value={statusFilter}
            onChange={(e) => {
              const val = e.target.value;
              setStatusFilter(val);
              setPage(1);
              void fetchFiltered({ status: val, page: 1 });
            }}
            className="min-h-11 rounded-lg border border-input bg-surface px-3 text-xs text-foreground"
          >
            <option value="ALL">All Statuses</option>
            {SHOP_ENQUIRY_STATUS_OPTIONS.map((st) => (
              <option key={st} value={st}>
                {CUSTOMER_STATUS_LABELS[st]}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by selected shop"
            value={shopFilter}
            onChange={(e) => {
              const val = e.target.value;
              setShopFilter(val);
              setPage(1);
              void fetchFiltered({ shopId: val, page: 1 });
            }}
            className="min-h-11 rounded-lg border border-input bg-surface px-3 text-xs text-foreground"
          >
            <option value="ALL">All Shops</option>
            {result.shops.map((sh) => (
              <option key={sh.id} value={sh.id}>
                {sh.name} ({sh.city})
              </option>
            ))}
          </select>

          <div className="flex gap-2">
            <select
              aria-label="Filter by submission date"
              value={dateFilter}
              onChange={(e) => {
                const val = e.target.value;
                setDateFilter(val);
                setPage(1);
                void fetchFiltered({ dateFilter: val, page: 1 });
              }}
              className="min-h-11 flex-1 rounded-lg border border-input bg-surface px-2.5 text-xs text-foreground"
            >
              {SHOP_ENQUIRY_DATE_FILTERS.map((df) => (
                <option key={df} value={df}>
                  {df === "ALL" ? "Any Date" : df.replace(/_/g, " ")}
                </option>
              ))}
            </select>

            <select
              aria-label="Sort enquiries"
              value={sortBy}
              onChange={(e) => {
                const val = e.target.value;
                setSortBy(val);
                setPage(1);
                void fetchFiltered({ sort: val, page: 1 });
              }}
              className="min-h-11 flex-1 rounded-lg border border-input bg-surface px-2.5 text-xs text-foreground"
            >
              <option value="newest">Newest</option>
              <option value="recently_updated">Updated</option>
              <option value="oldest">Oldest</option>
            </select>
          </div>
        </CardContent>
      </Card>

      {errorMsg ? (
        <Alert variant="error">
          <ShieldAlert className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>Error Loading Enquiries</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span>{errorMsg}</span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void fetchFiltered()}
              className="min-h-11"
            >
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2" aria-label="Loading enquiries">
          <Skeleton className="h-56 w-full rounded-2xl" />
          <Skeleton className="h-56 w-full rounded-2xl" />
        </div>
      ) : result.items.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <MessageSquare className="h-5 w-5 text-primary" aria-hidden="true" />
              <span>
                {hasFiltersApplied ? "No Matching Enquiries Found" : "No Enquiries Submitted Yet"}
              </span>
            </CardTitle>
            <CardDescription>
              {hasFiltersApplied
                ? "Try clearing your search or status/shop filters to view all submitted enquiries."
                : "Configure a custom PC in the builder, review its Final Build Summary, and submit an enquiry to receive a unique reference ID."}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            {hasFiltersApplied ? (
              <Button
                type="button"
                variant="outline"
                onClick={handleResetFilters}
                className="min-h-11"
              >
                Clear Filters
              </Button>
            ) : (
              <>
                <Button asChild className="min-h-11">
                  <Link href="/my-builds">Review Saved Builds</Link>
                </Button>
                <Button variant="outline" asChild className="min-h-11">
                  <Link href="/shops">Browse Approved Shops</Link>
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {result.items.map((enq) => (
              <Card key={enq.id}>
                <CardHeader className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-sm font-bold text-primary">
                      {enq.enquiryNo}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge status={enq.status} />
                      <StatusBadge status={enq.compatibilityStatus} />
                    </div>
                  </div>
                  <CardTitle className="text-lg">{enq.buildName}</CardTitle>
                  <CardDescription className="flex items-center gap-1.5 text-xs">
                    <Store className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {enq.shop.name}
                      {enq.shop.city ? ` (${enq.shop.city}, ${enq.shop.state})` : ""}
                    </span>
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4 text-xs">
                  <div className="flex flex-wrap items-center gap-3 text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
                      {enq.itemCount} components
                    </span>
                    <span className="flex items-center gap-1">
                      <Zap className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      PSU {enq.recommendedPsuWatts}W+
                    </span>
                    <span className="flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                      Submitted {new Date(enq.submittedAt || enq.createdAt).toLocaleDateString()}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      Updated {new Date(enq.updatedAt).toLocaleDateString()}
                    </span>
                  </div>

                  {enq.latestVisibleActivity ? (
                    <div className="rounded-xl border border-border bg-surface-elevated p-2.5 text-xs">
                      <p className="font-medium text-foreground">
                        Latest update: {enq.latestVisibleActivity.description}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {new Date(enq.latestVisibleActivity.createdAt).toLocaleString()}
                      </p>
                    </div>
                  ) : null}

                  <Button variant="outline" asChild className="min-h-11 w-full">
                    <Link href={`/my-enquiries/${enq.id}`}>
                      <span>View Enquiry &amp; Track Progress</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>

          {result.pagination.totalPages > 1 ? (
            <div className="flex items-center justify-between gap-3 pt-2 text-xs">
              <span className="text-muted-foreground">
                Page {result.pagination.page} of {result.pagination.totalPages} (
                {result.pagination.totalCount} total)
              </span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={result.pagination.page <= 1}
                  onClick={() => {
                    const prev = Math.max(1, result.pagination.page - 1);
                    setPage(prev);
                    void fetchFiltered({ page: prev });
                  }}
                  className="min-h-10"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Previous</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={result.pagination.page >= result.pagination.totalPages}
                  onClick={() => {
                    const next = Math.min(result.pagination.totalPages, result.pagination.page + 1);
                    setPage(next);
                    void fetchFiltered({ page: next });
                  }}
                  className="min-h-10"
                >
                  <span>Next</span>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
