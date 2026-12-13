import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ShieldCheck, Store } from "lucide-react";
import { ComponentImageGallery } from "@/components/customer/component-image-gallery";
import { SelectComponentButton } from "@/components/customer/select-component-button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { buildComponentSpecSections } from "@/lib/catalogue/spec-sections";
import { getPublicSiteOrigin } from "@/lib/seo/site-url";
import { publicShopSlugSchema } from "@/lib/validation/shop";
import {
  getPublicComponentBySlug,
  type PublicComponentShopAvailability,
} from "@/services/catalogue.service";
import { getPersistedShopSelection } from "@/services/shop-selection.service";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ shop?: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const component = await getPublicComponentBySlug(slug);
  if (!component) {
    return { title: "Component Not Found" };
  }
  const origin = getPublicSiteOrigin();
  const title = `${component.brand} ${component.modelName}`;
  const description =
    component.shortSpecSummary ||
    `Explore verified specifications and shop availability for ${title} on BuildMyRig.`;

  return {
    title,
    description,
    alternates: {
      canonical: `${origin}/components/${component.slug}`,
    },
  };
}

function getAvailabilityBadgeProps(avail: PublicComponentShopAvailability): {
  variant: "success" | "warning" | "error" | "neutral";
  label: string;
} {
  switch (avail.status) {
    case "AVAILABLE":
      return { variant: "success", label: `Available at ${avail.shopName}` };
    case "LIMITED":
      return { variant: "warning", label: `Limited Stock at ${avail.shopName}` };
    case "OUT_OF_STOCK":
      return { variant: "error", label: `Out of Stock at ${avail.shopName}` };
    case "DISCONTINUED":
      return { variant: "neutral", label: `Discontinued at ${avail.shopName}` };
    case "TEMPORARILY_UNAVAILABLE":
      return { variant: "neutral", label: `Temporarily Unavailable at ${avail.shopName}` };
    default:
      return { variant: "neutral", label: `Not Stocked at ${avail.shopName}` };
  }
}

export default async function PublicComponentDetailPage({ params, searchParams }: PageProps) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const parsedSlug = publicShopSlugSchema.safeParse(slug);
  if (!parsedSlug.success) {
    notFound();
  }

  const selection = await getPersistedShopSelection({
    requestedShopSlug: query.shop?.trim() || undefined,
  }).catch(() => null);

  const activeShop = selection?.selectedShop ?? null;
  const component = await getPublicComponentBySlug(parsedSlug.data, {
    shopSlug: activeShop?.slug,
  });

  if (!component) {
    notFound();
  }

  const specSections = buildComponentSpecSections(component);
  const availBadge = component.shopAvailability
    ? getAvailabilityBadgeProps(component.shopAvailability)
    : null;

  return (
    <div className="space-y-6">
      <div>
        <Button variant="ghost" size="sm" asChild className="-ml-3">
          <Link href={`/components/category/${component.category.slug}`}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to {component.category.name}</span>
          </Link>
        </Button>
      </div>

      <section className="grid grid-cols-1 gap-6 rounded-2xl border border-border bg-surface p-5 sm:p-8 lg:grid-cols-3">
        <ComponentImageGallery
          componentName={`${component.brand} ${component.modelName}`}
          images={component.images}
          fallbackUrl={component.primaryImageUrl}
        />

        <div className="space-y-4 lg:col-span-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="primary">{component.category.name}</Badge>
            <Badge variant="neutral" className="font-mono">
              {component.skuCode}
            </Badge>
            {availBadge ? (
              <Badge variant={availBadge.variant}>{availBadge.label}</Badge>
            ) : (
              <Badge variant="neutral">Select a Shop for Stock Status</Badge>
            )}
          </div>

          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            {component.brand} {component.modelName}
          </h1>

          {component.shortSpecSummary ? (
            <p className="text-sm font-medium text-secondary-foreground">
              {component.shortSpecSummary}
            </p>
          ) : null}

          {component.description ? (
            <p className="text-sm leading-relaxed text-muted-foreground">{component.description}</p>
          ) : null}

          {component.shopAvailability && !component.shopAvailability.selectable ? (
            <Alert variant="warning">
              <Store className="h-4 w-4" aria-hidden="true" />
              <AlertTitle>
                Unavailable for Selection at {component.shopAvailability.shopName}
              </AlertTitle>
              <AlertDescription>
                This master catalogue component is not currently stocked as Available/Limited at
                your selected shop. Switch shops or choose an in-stock alternative.
              </AlertDescription>
            </Alert>
          ) : null}

          <div className="flex flex-col gap-2.5 pt-1 sm:flex-row">
            <div className="sm:min-w-48">
              <SelectComponentButton
                componentId={component.id}
                componentName={`${component.brand} ${component.modelName}`}
                activeShopSlug={activeShop?.slug ?? null}
                shopAvailability={component.shopAvailability}
                fullWidth
              />
            </div>
            <Button variant="outline" asChild className="min-h-11">
              <Link href="/shops">Check Approved Shops</Link>
            </Button>
            <Button variant="outline" asChild className="min-h-11">
              <Link href={`/compare?category=${component.category.slug}&ids=${component.id}`}>
                Compare in {component.category.name}
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {!component.compatibilityReadiness.ready ? (
        <Alert variant="warning">
          <AlertTitle>Compatibility Attributes Under Review</AlertTitle>
          <AlertDescription>
            Some technical parameters (
            {component.compatibilityReadiness.missingAttributes.join(", ")}) are missing from the
            master catalogue. Verify physical clearance and compatibility directly with your chosen
            shop before ordering.
          </AlertDescription>
        </Alert>
      ) : (
        <Alert variant="info">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <AlertTitle>Structured Compatibility Specifications Verified</AlertTitle>
          </div>
          <AlertDescription>
            All pricing and final build quotations are handled privately by your selected approved
            shop via WhatsApp.
          </AlertDescription>
        </Alert>
      )}

      <div className="space-y-4">
        {specSections.map((section) => (
          <Card key={section.title}>
            <CardHeader>
              <CardTitle className="text-lg">{section.title}</CardTitle>
              <CardDescription>
                Verified technical attributes stored in the central BuildMyRig catalogue.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <dl className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
                {section.rows.map((row) => (
                  <div
                    key={`${section.title}-${row.label}`}
                    className="flex items-start justify-between gap-3 rounded-lg border border-border bg-surface-elevated px-3.5 py-2.5"
                  >
                    <dt className="text-muted-foreground">{row.label}</dt>
                    <dd className="text-right font-mono font-medium text-foreground">
                      {row.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
