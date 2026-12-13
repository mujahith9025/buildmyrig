"use client";

import Link from "next/link";
import { Cpu, Search } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { CategoryDto } from "@/services/category.service";
import type { CustomerShopComponentDto } from "@/services/customer-availability.service";

export function ShopAvailableCatalogue({
  shopSlug,
  shopName,
  categories,
  initialItems,
  initialTotalPages,
}: {
  shopSlug: string;
  shopName: string;
  categories: CategoryDto[];
  initialItems: CustomerShopComponentDto[];
  initialTotalPages: number;
}) {
  const [items, setItems] = useState(initialItems);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(initialTotalPages);
  const [category, setCategory] = useState("");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);

  async function fetchAvailable(nextPage = 1, nextCat = category) {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(nextPage), pageSize: "12" });
      if (nextCat) params.set("category", nextCat);
      if (q.trim()) params.set("q", q.trim());

      const res = await fetch(`/api/v1/shops/${shopSlug}/components?${params.toString()}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: {
          items: CustomerShopComponentDto[];
          pagination: { page: number; totalPages: number };
        };
      };
      if (res.ok && json.ok && json.data) {
        setItems(json.data.items);
        setPage(json.data.pagination.page);
        setTotalPages(json.data.pagination.totalPages);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Available PC Components at {shopName}</CardTitle>
        <CardDescription>
          Live shop-specific hardware availability (zero automated prices displayed; request custom
          quotes via build enquiry).
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void fetchAvailable(1);
          }}
          className="grid grid-cols-1 gap-2.5 sm:grid-cols-3"
        >
          <Input
            aria-label={`Search available components at ${shopName}`}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search processor, GPU, RAM..."
          />
          <select
            aria-label="Filter shop components by category"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              void fetchAvailable(1, e.target.value);
            }}
            className="min-h-11 rounded-lg border border-border bg-surface px-3 py-2 text-base md:text-sm"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
          <Button type="submit" variant="secondary" loading={loading}>
            <Search className="h-4 w-4" aria-hidden="true" />
            <span>Search Shop Stock</span>
          </Button>
        </form>

        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No stocked components listed under the active filter yet. You can still select this shop
            and configure a custom PC request.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <div
                key={item.componentId}
                className="flex flex-col justify-between gap-2 rounded-lg border border-border bg-surface-elevated p-3 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Badge variant="neutral">{item.category.name}</Badge>
                    <p className="mt-1 font-display text-sm font-semibold text-foreground">
                      {item.brand} {item.modelName}
                    </p>
                  </div>
                  {item.primaryImageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.primaryImageUrl}
                      alt={`${item.brand} ${item.modelName}`}
                      width={40}
                      height={40}
                      loading="lazy"
                      decoding="async"
                      className="h-10 w-10 shrink-0 rounded border border-border object-cover"
                    />
                  ) : (
                    <Cpu className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  )}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <Badge variant={item.availabilityStatus === "AVAILABLE" ? "success" : "warning"}>
                    {item.availabilityStatus === "LIMITED" ? "Limited Stock" : "Available"}
                  </Badge>
                  <Link
                    href={`/components/${item.slug}`}
                    className="font-medium text-primary hover:underline"
                  >
                    View Specs
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}

        {totalPages > 1 ? (
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>
              Page {page} of {totalPages}
            </span>
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={page <= 1 || loading}
                onClick={() => void fetchAvailable(page - 1)}
              >
                Previous
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={page >= totalPages || loading}
                onClick={() => void fetchAvailable(page + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
