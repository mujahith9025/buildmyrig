import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Clock, Layers, Mail, MapPin, Phone, ShieldCheck } from "lucide-react";
import { SelectShopAction } from "@/components/customer/select-shop-action";
import { ShopAvailableCatalogue } from "@/components/customer/shop-available-catalogue";
import { ShopPublicReviews } from "@/components/customer/shop-public-reviews";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getPublicSiteOrigin } from "@/lib/seo/site-url";
import { SHOP_DAY_KEYS, publicShopSlugSchema } from "@/lib/validation/shop";
import { listCategories } from "@/services/category.service";
import { listShopAvailableComponents } from "@/services/customer-availability.service";
import { getPublicShopBySlug } from "@/services/public-shop.service";
import { getPublicShopReviewsSummary } from "@/services/review.service";
import { getPersistedShopSelection } from "@/services/shop-selection.service";
import type { ShopDayKey } from "@/types/database.types";

export const dynamic = "force-dynamic";

const DAY_NAMES: Record<ShopDayKey, string> = {
  mon: "Mon",
  tue: "Tue",
  wed: "Wed",
  thu: "Thu",
  fri: "Fri",
  sat: "Sat",
  sun: "Sun",
};

const FULFILLMENT_LABELS: Record<string, string> = {
  LOCAL_PICKUP: "Local Showroom Pickup",
  CITY_DELIVERY: "Same-City Delivery",
  PAN_INDIA: "Pan-India Shipping",
};

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const parsed = publicShopSlugSchema.safeParse(slug);
  if (!parsed.success) {
    return { title: "Shop Not Found" };
  }
  const shop = await getPublicShopBySlug(parsed.data);
  if (!shop) {
    return { title: "Shop Not Found" };
  }
  const origin = getPublicSiteOrigin();
  const description =
    shop.description?.slice(0, 155) ||
    `${shop.name} in ${shop.city}, ${shop.state} — Approved BuildMyRig PC builder partner shop.`;

  return {
    title: `${shop.name} — ${shop.city}, ${shop.state}`,
    description,
    alternates: {
      canonical: `${origin}/shops/${shop.slug}`,
    },
    openGraph: {
      title: `${shop.name} | BuildMyRig`,
      description,
      url: `${origin}/shops/${shop.slug}`,
    },
  };
}

export default async function PublicShopDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const parsedSlug = publicShopSlugSchema.safeParse(slug);
  if (!parsedSlug.success) {
    notFound();
  }

  const shop = await getPublicShopBySlug(parsedSlug.data);
  if (!shop) {
    notFound();
  }

  const [catRes, availRes, selectionRes, reviewsRes] = await Promise.all([
    listCategories({ includeInactive: false }),
    listShopAvailableComponents(shop.slug, { page: 1, pageSize: 12 }),
    getPersistedShopSelection().catch(() => null),
    getPublicShopReviewsSummary(shop.id, { page: 1, pageSize: 6 }),
  ]);

  const isCurrentlySelected = selectionRes?.selectedShop?.slug === shop.slug;
  const origin = getPublicSiteOrigin();
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "ComputerStore",
    name: shop.name,
    url: `${origin}/shops/${shop.slug}`,
    address: {
      "@type": "PostalAddress",
      streetAddress: shop.addressLine1,
      addressLocality: shop.city,
      addressRegion: shop.state,
      postalCode: shop.pincode,
    },
    ...(shop.ratingSummary &&
    shop.ratingSummary.publishedReviewCount > 0 &&
    shop.ratingSummary.averageRating !== null
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: shop.ratingSummary.averageRating,
            reviewCount: shop.ratingSummary.publishedReviewCount,
          },
        }
      : {}),
  };

  return (
    <div className="space-y-6 pb-20 md:pb-0">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
        }}
      />
      <div>
        <Button variant="ghost" size="sm" asChild className="-ml-3">
          <Link href="/shops">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Approved Shops</span>
          </Link>
        </Button>
      </div>

      <section className="overflow-hidden rounded-2xl border border-border bg-surface">
        {shop.bannerUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={shop.bannerUrl}
            alt={`${shop.name} storefront banner`}
            className="aspect-[16/5] w-full object-cover"
          />
        ) : null}

        <div className="space-y-4 p-5 sm:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3.5">
              {shop.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={shop.logoUrl}
                  alt={`${shop.name} logo`}
                  className="h-14 w-14 shrink-0 rounded-xl border border-border object-cover"
                />
              ) : (
                <div
                  className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 font-display text-lg font-bold text-primary"
                  aria-hidden="true"
                >
                  {shop.name.slice(0, 2).toUpperCase()}
                </div>
              )}

              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="success">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Verified Partner Shop</span>
                  </Badge>
                  {shop.availablePartsCount > 0 ? (
                    <Badge variant="primary">{shop.availablePartsCount} Available Components</Badge>
                  ) : null}
                </div>
                <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
                  {shop.name}
                </h1>
                <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                  <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {shop.city}, {shop.state} {shop.pincode}
                  </span>
                </p>
              </div>
            </div>

            <SelectShopAction
              shopSlug={shop.slug}
              shopName={shop.name}
              whatsappLink={shop.whatsappLink}
              isCurrentlySelected={isCurrentlySelected}
            />
          </div>

          {shop.description ? (
            <p className="max-w-3xl text-sm leading-relaxed text-secondary-foreground sm:text-base">
              {shop.description}
            </p>
          ) : null}

          <div className="flex flex-wrap gap-1.5">
            {shop.fulfillmentModes.map((mode) => (
              <Badge key={mode} variant="neutral">
                {FULFILLMENT_LABELS[mode] ?? mode}
              </Badge>
            ))}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Location &amp; Contact</CardTitle>
            <CardDescription>
              Direct communication channels for build discussions and store visits.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p className="text-secondary-foreground">
              {shop.addressLine1}, {shop.city}, {shop.state} {shop.pincode}
            </p>
            {shop.serviceAreas.length > 0 ? (
              <p className="text-xs text-muted-foreground">
                Service Areas: {shop.serviceAreas.join(", ")}
              </p>
            ) : null}
            <div className="space-y-2 pt-1">
              <a
                href={`tel:${shop.contactPhone}`}
                className="flex min-h-11 items-center gap-2 text-primary hover:underline"
              >
                <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="font-mono">{shop.contactPhone}</span>
              </a>
              <a
                href={`mailto:${shop.contactEmail}`}
                className="flex min-h-11 items-center gap-2 text-primary hover:underline"
              >
                <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{shop.contactEmail}</span>
              </a>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              <CardTitle>Operating Hours</CardTitle>
            </div>
            <CardDescription>
              Hardware availability and component pricing are confirmed directly with the shop on
              WhatsApp.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-1 gap-1.5 text-xs sm:grid-cols-2">
              {SHOP_DAY_KEYS.map((day) => {
                const entry = shop.businessHours[day];
                return (
                  <div
                    key={day}
                    className="flex items-center justify-between rounded border border-border bg-surface-elevated px-3 py-2"
                  >
                    <dt className="font-semibold">{DAY_NAMES[day]}</dt>
                    <dd className="font-mono text-muted-foreground">
                      {entry
                        ? entry.closed
                          ? "Closed"
                          : `${entry.open}–${entry.close}`
                        : "By Appointment"}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </CardContent>
        </Card>
      </div>

      {shop.categoryBreakdown.length > 0 ? (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              <CardTitle>Available Hardware Categories</CardTitle>
            </div>
            <CardDescription>
              Tap a stocked category to inspect verified component specs available at {shop.name}.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {shop.categoryBreakdown.map((cat) => (
              <Link
                key={cat.id}
                href={`/components?shop=${shop.slug}&category=${cat.slug}`}
                className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-border bg-surface-elevated px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary hover:text-primary"
              >
                <span>{cat.name}</span>
                <Badge variant="primary">{cat.availableCount}</Badge>
              </Link>
            ))}
          </CardContent>
        </Card>
      ) : null}

      <ShopAvailableCatalogue
        shopSlug={shop.slug}
        shopName={shop.name}
        categories={catRes.categories}
        initialItems={availRes?.items ?? []}
        initialTotalPages={availRes?.pagination.totalPages ?? 1}
      />

      <ShopPublicReviews shopSlug={shop.slug} shopName={shop.name} initialData={reviewsRes} />
    </div>
  );
}
