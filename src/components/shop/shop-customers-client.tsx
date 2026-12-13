"use client";

import Link from "next/link";
import { Mail, MapPin, Phone, Search, ShieldCheck, Users } from "lucide-react";
import { useState } from "react";
import { StatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { ShopCustomersListDto } from "@/services/shop-customers.service";

interface ShopCustomersClientProps {
  initialData: ShopCustomersListDto;
}

export function ShopCustomersClient({ initialData }: ShopCustomersClientProps) {
  const [query, setQuery] = useState("");
  const trimmed = query.trim().toLowerCase();

  const filtered = trimmed
    ? initialData.customers.filter((c) =>
        `${c.displayName} ${c.email ?? ""} ${c.phone ?? ""} ${c.city ?? ""} ${c.latestEnquiryNo} ${c.latestBuildName}`
          .toLowerCase()
          .includes(trimmed),
      )
    : initialData.customers;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Shop Customers</h1>
          <p className="text-sm text-muted-foreground">
            Authorized customer records derived strictly from enquiries submitted to your shop.
          </p>
        </div>
        <Badge variant={initialData.canViewPii ? "success" : "neutral"}>
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            {initialData.canViewPii ? "Full Contact Access (Owner/Manager)" : "Staff Masked Mode"}
          </span>
        </Badge>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-3 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <label htmlFor="shop-customer-search" className="sr-only">
              Search authorized shop customers
            </label>
            <input
              id="shop-customer-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search customer name, city, enquiry reference, or build..."
              className="min-h-11 w-full rounded-lg border border-border bg-card pl-9 pr-3 text-sm text-foreground"
            />
          </div>
          <p className="text-xs text-muted-foreground tabular-nums">
            Showing {filtered.length} of {initialData.totalCustomers} customers
          </p>
        </CardContent>
      </Card>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-2 py-10 text-center">
            <Users className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
            <p className="text-sm font-medium text-foreground">No matching customer records</p>
            <p className="max-w-md text-xs text-muted-foreground">
              Customers appear here automatically once they submit a custom PC build enquiry to your
              shop.
            </p>
            <Button variant="outline" size="sm" asChild className="mt-2">
              <Link href="/shop/enquiries">Open Enquiry Inbox</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((customer) => (
            <Card key={customer.customerId} className="flex flex-col justify-between">
              <CardHeader className="space-y-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <CardTitle className="truncate text-base">{customer.displayName}</CardTitle>
                    {customer.city ? (
                      <CardDescription className="flex items-center gap-1 text-xs">
                        <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{customer.city}</span>
                      </CardDescription>
                    ) : null}
                  </div>
                  <StatusBadge status={customer.latestStatus} />
                </div>

                {initialData.canViewPii ? (
                  <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                    {customer.email ? (
                      <span className="inline-flex items-center gap-1 break-all">
                        <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        {customer.email}
                      </span>
                    ) : null}
                    {customer.phone ? (
                      <span className="inline-flex items-center gap-1 font-mono">
                        <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        {customer.phone}
                      </span>
                    ) : null}
                  </div>
                ) : null}
              </CardHeader>

              <CardContent className="space-y-3">
                <div className="rounded-lg border border-border bg-surface-elevated p-3 text-xs">
                  <p className="font-semibold text-foreground">
                    Latest Enquiry: {customer.latestEnquiryNo}
                  </p>
                  <p className="text-muted-foreground">{customer.latestBuildName}</p>
                  <p className="mt-1 text-muted-foreground tabular-nums">
                    Total: {customer.totalEnquiries} · Active: {customer.activeEnquiries} ·
                    Completed: {customer.completedEnquiries}
                    {customer.openFollowUpsCount > 0
                      ? ` · Open Follow-ups: ${customer.openFollowUpsCount}`
                      : ""}
                  </p>
                </div>

                <Button variant="outline" size="sm" asChild className="min-h-10 w-full">
                  <Link href={`/shop/enquiries/${customer.latestEnquiryId}`}>
                    Inspect Latest Enquiry
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
