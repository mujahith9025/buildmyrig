"use client";

import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  Clock,
  Cpu,
  Filter,
  Inbox,
  MapPin,
  Search,
  SlidersHorizontal,
  User,
  Zap,
} from "lucide-react";
import { useState } from "react";
import { StatusBadge } from "@/components/shared/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { PC_BUILD_PURPOSES, PC_BUILD_PURPOSE_LABELS } from "@/lib/builder/selection-rules";
import {
  SHOP_ENQUIRY_DATE_FILTERS,
  SHOP_ENQUIRY_FOLLOWUP_FILTERS,
  SHOP_ENQUIRY_SORT_OPTIONS,
  SHOP_ENQUIRY_STATUS_OPTIONS,
  type ShopEnquiryFilterInput,
} from "@/lib/validation/shop-enquiry";
import type { ShopEnquiryInboxListDto } from "@/services/shop-enquiry.service";

interface ShopEnquiryInboxClientProps {
  initialData: ShopEnquiryInboxListDto;
  initialFilter: ShopEnquiryFilterInput;
}

export function ShopEnquiryInboxClient({
  initialData,
  initialFilter,
}: ShopEnquiryInboxClientProps) {
  const [data, setData] = useState<ShopEnquiryInboxListDto>(initialData);
  const [filter, setFilter] = useState<ShopEnquiryFilterInput>(initialFilter);
  const [searchInput, setSearchInput] = useState(initialFilter.q ?? "");
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function fetchInbox(nextFilter: ShopEnquiryFilterInput) {
    setLoading(true);
    setErrorMsg(null);
    setFilter(nextFilter);

    try {
      const params = new URLSearchParams();
      if (nextFilter.q?.trim()) params.set("q", nextFilter.q.trim());
      if (nextFilter.status !== "ALL") params.set("status", nextFilter.status);
      if (nextFilter.purpose !== "ALL") params.set("purpose", nextFilter.purpose);
      if (nextFilter.dateFilter !== "ALL") params.set("dateFilter", nextFilter.dateFilter);
      if (nextFilter.followUpFilter !== "ALL") {
        params.set("followUpFilter", nextFilter.followUpFilter);
      }
      if (nextFilter.sort !== "newest") params.set("sort", nextFilter.sort);
      params.set("page", String(nextFilter.page));
      params.set("pageSize", String(nextFilter.pageSize));

      const res = await fetch(`/api/v1/shop/enquiries?${params.toString()}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: { message?: string };
        data?: ShopEnquiryInboxListDto;
      };

      if (!res.ok || !json.ok || !json.data) {
        setErrorMsg(json.error?.message ?? "Unable to load shop enquiries.");
        return;
      }
      setData(json.data);
    } catch {
      setErrorMsg("Network error while loading shop enquiry inbox.");
    } finally {
      setLoading(false);
    }
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    void fetchInbox({ ...filter, q: searchInput.trim() || undefined, page: 1 });
  }

  function handleClearFilters() {
    setSearchInput("");
    void fetchInbox({
      status: "ALL",
      purpose: "ALL",
      dateFilter: "ALL",
      followUpFilter: "ALL",
      sort: "newest",
      page: 1,
      pageSize: filter.pageSize,
    });
    setFilterSheetOpen(false);
  }

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="primary">{data.memberRole}</Badge>
            <Badge variant="neutral" className="font-mono">
              {data.metrics.totalEnquiries} Total
            </Badge>
            {data.metrics.pendingFollowUpsCount > 0 ? (
              <Badge variant="warning">{data.metrics.pendingFollowUpsCount} Due Follow-Ups</Badge>
            ) : null}
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            Shop Enquiry Inbox
          </h1>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Inspect custom PC configurations, review customer requirements, and manage follow-ups
            strictly for your authorized shop.
          </p>
        </div>

        <Button variant="outline" size="sm" asChild className="min-h-11 shrink-0">
          <Link href="/shop/dashboard">Back to Overview</Link>
        </Button>
      </div>

      {/* Top Mobile-First Search & Filter Bar */}
      <Card className="rounded-2xl">
        <CardContent className="space-y-3 pt-5">
          <form onSubmit={handleSearchSubmit} className="flex min-w-0 gap-2">
            <div className="relative min-w-0 flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                aria-label="Search enquiries by reference, customer name, or build"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search Ref ID (BMR-ENQ-...), customer, or build..."
                className="min-w-0 pl-9"
              />
            </div>
            <Button type="submit" loading={loading} className="min-h-11 shrink-0">
              Search
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setFilterSheetOpen(true)}
              aria-label="Open enquiry filters"
              className="min-h-11 shrink-0"
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Filters</span>
            </Button>
          </form>

          {/* Quick Status Filter Strip */}
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                "ALL",
                "NEW",
                "WHATSAPP_INITIATED",
                "CONTACTED",
                "UNDER_DISCUSSION",
                "CONFIRMED",
              ] as const
            ).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => void fetchInbox({ ...filter, status: st, page: 1 })}
                className={`min-h-11 rounded-full border px-3 text-xs font-medium transition-colors ${
                  filter.status === st
                    ? "border-primary bg-primary font-semibold text-on-primary"
                    : "border-border bg-surface-elevated text-muted-foreground hover:border-primary/40 hover:text-foreground"
                }`}
              >
                {st === "ALL" ? "All Statuses" : st.replace(/_/g, " ")}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {errorMsg ? (
        <Alert variant="error">
          <AlertTitle>Unable to Refresh Inbox</AlertTitle>
          <AlertDescription>{errorMsg}</AlertDescription>
        </Alert>
      ) : null}

      {/* Inbox List */}
      {data.items.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Inbox className="h-5 w-5 text-primary" aria-hidden="true" />
              <span>No Matching Enquiries Found</span>
            </CardTitle>
            <CardDescription>
              No enquiries match your active search or status filters in this shop.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" onClick={handleClearFilters} className="min-h-11">
              Clear All Filters
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {data.items.map((item) => (
            <Card key={item.id} data-testid={`shop-enquiry-card-${item.enquiryNo}`}>
              <CardHeader className="space-y-2 pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-sm font-bold text-primary">{item.enquiryNo}</span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusBadge status={item.status} />
                    <StatusBadge status={item.compatibilityStatus} />
                  </div>
                </div>
                <CardTitle className="text-lg">{item.buildName}</CardTitle>
                <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1 font-medium text-foreground">
                    <User className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    {item.customerName}
                  </span>
                  {item.customerLocation ? (
                    <span className="flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                      {item.customerLocation}
                    </span>
                  ) : null}
                  {item.purposeLabel ? <Badge variant="neutral">{item.purposeLabel}</Badge> : null}
                </div>
              </CardHeader>

              <CardContent className="space-y-3 text-xs">
                <div className="flex flex-wrap items-center gap-3 text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
                    {item.itemCount} components
                  </span>
                  <span className="flex items-center gap-1">
                    <Zap className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    PSU {item.recommendedPsuWatts}W+
                  </span>
                  <span className="flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                    {new Date(item.createdAt).toLocaleDateString()}
                  </span>
                </div>

                {item.nextFollowUpAt ? (
                  <div
                    className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 ${
                      item.isFollowUpDue
                        ? "border-warning/50 bg-warning/10 text-warning-fg"
                        : "border-border bg-surface-elevated text-muted-foreground"
                    }`}
                  >
                    <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      Follow-up {item.isFollowUpDue ? "Due:" : "Scheduled:"}{" "}
                      {new Date(item.nextFollowUpAt).toLocaleString()}
                    </span>
                  </div>
                ) : null}

                <Button asChild className="min-h-11 w-full justify-between">
                  <Link href={`/shop/enquiries/${item.id}`}>
                    <span>Open Enquiry &amp; Inspect Build</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Pagination */}
      {data.pagination.totalPages > 1 ? (
        <div className="flex items-center justify-between gap-2 text-xs">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={data.pagination.page <= 1 || loading}
            onClick={() => void fetchInbox({ ...filter, page: data.pagination.page - 1 })}
            className="min-h-10"
          >
            Previous
          </Button>
          <span className="text-muted-foreground">
            Page {data.pagination.page} of {data.pagination.totalPages} (
            {data.pagination.totalCount} enquiries)
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={data.pagination.page >= data.pagination.totalPages || loading}
            onClick={() => void fetchInbox({ ...filter, page: data.pagination.page + 1 })}
            className="min-h-10"
          >
            Next
          </Button>
        </div>
      ) : null}

      {/* Mobile-First Filter Bottom Sheet */}
      <Sheet open={filterSheetOpen} onOpenChange={setFilterSheetOpen}>
        <SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Filter &amp; Sort Shop Enquiries</span>
            </SheetTitle>
            <SheetDescription>
              Narrow enquiries strictly within your approved shop using live database attributes.
            </SheetDescription>
          </SheetHeader>

          <div className="mt-4 space-y-4 text-xs">
            <div className="space-y-1.5">
              <label htmlFor="shop-filter-status" className="block font-medium text-foreground">
                Enquiry Status
              </label>
              <select
                id="shop-filter-status"
                value={filter.status}
                onChange={(e) =>
                  setFilter({
                    ...filter,
                    status: e.target.value as ShopEnquiryFilterInput["status"],
                  })
                }
                className="min-h-11 w-full rounded-lg border border-input bg-surface px-3 text-sm text-foreground"
              >
                <option value="ALL">All Statuses</option>
                {SHOP_ENQUIRY_STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {st.replace(/_/g, " ")}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="shop-filter-purpose" className="block font-medium text-foreground">
                PC Purpose
              </label>
              <select
                id="shop-filter-purpose"
                value={filter.purpose}
                onChange={(e) =>
                  setFilter({
                    ...filter,
                    purpose: e.target.value as ShopEnquiryFilterInput["purpose"],
                  })
                }
                className="min-h-11 w-full rounded-lg border border-input bg-surface px-3 text-sm text-foreground"
              >
                <option value="ALL">All PC Purposes</option>
                {PC_BUILD_PURPOSES.map((p) => (
                  <option key={p} value={p}>
                    {PC_BUILD_PURPOSE_LABELS[p]}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="shop-filter-date" className="block font-medium text-foreground">
                  Created Date
                </label>
                <select
                  id="shop-filter-date"
                  value={filter.dateFilter}
                  onChange={(e) =>
                    setFilter({
                      ...filter,
                      dateFilter: e.target.value as ShopEnquiryFilterInput["dateFilter"],
                    })
                  }
                  className="min-h-11 w-full rounded-lg border border-input bg-surface px-3 text-sm text-foreground"
                >
                  {SHOP_ENQUIRY_DATE_FILTERS.map((df) => (
                    <option key={df} value={df}>
                      {df.replace(/_/g, " ")}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="shop-filter-followup" className="block font-medium text-foreground">
                  Follow-Up Status
                </label>
                <select
                  id="shop-filter-followup"
                  value={filter.followUpFilter}
                  onChange={(e) =>
                    setFilter({
                      ...filter,
                      followUpFilter: e.target.value as ShopEnquiryFilterInput["followUpFilter"],
                    })
                  }
                  className="min-h-11 w-full rounded-lg border border-input bg-surface px-3 text-sm text-foreground"
                >
                  {SHOP_ENQUIRY_FOLLOWUP_FILTERS.map((ff) => (
                    <option key={ff} value={ff}>
                      {ff.replace(/_/g, " ")}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="shop-filter-sort" className="block font-medium text-foreground">
                Sort Order
              </label>
              <select
                id="shop-filter-sort"
                value={filter.sort}
                onChange={(e) =>
                  setFilter({
                    ...filter,
                    sort: e.target.value as ShopEnquiryFilterInput["sort"],
                  })
                }
                className="min-h-11 w-full rounded-lg border border-input bg-surface px-3 text-sm text-foreground"
              >
                {SHOP_ENQUIRY_SORT_OPTIONS.map((so) => (
                  <option key={so} value={so}>
                    {so === "newest"
                      ? "Newest First"
                      : so === "oldest"
                        ? "Oldest First"
                        : "Recently Updated"}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-2 pt-2 sm:flex-row">
              <Button variant="outline" onClick={handleClearFilters} className="min-h-11 flex-1">
                Reset
              </Button>
              <Button
                onClick={() => {
                  setFilterSheetOpen(false);
                  void fetchInbox({ ...filter, q: searchInput.trim() || undefined, page: 1 });
                }}
                className="min-h-11 flex-1"
              >
                Apply Filters
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
