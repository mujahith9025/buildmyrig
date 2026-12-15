import Link from "next/link";
import { ArrowUpRight, CheckCircle2, MapPin, ShieldCheck, Store } from "lucide-react";
import type { PublicShopCardDto } from "@/services/public-shop.service";

interface TrustStage {
  step: string;
  label: string;
  highlight: string;
  detail: string;
}

const TRUST_STAGES: readonly TrustStage[] = [
  {
    step: "01",
    label: "Shop Verification",
    highlight: "Admin-Approved Stores",
    detail:
      "Every listed computer shop completes platform review before customers can select them or view inventory status.",
  },
  {
    step: "02",
    label: "Stock Transparency",
    highlight: "Shop-Specific Availability",
    detail:
      "Each vendor maintains independent catalogue availability states so you inspect parts stocked right where you enquire.",
  },
  {
    step: "03",
    label: "Rule Validation",
    highlight: "Honest Fit Feedback",
    detail:
      "CPU socket, RAM standard, chassis clearances, and wattage headroom return clear Compatible, Incompatible, or Needs Review outcomes.",
  },
  {
    step: "04",
    label: "Private Quotations",
    highlight: "Zero Public Price Guesswork",
    detail:
      "Component rates stay strictly private between you and your chosen shop, preventing inflated public markups or stale estimates.",
  },
  {
    step: "05",
    label: "Direct Handoff",
    highlight: "Tracked WhatsApp Enquiries",
    detail:
      "Saved build snapshots open cleanly in WhatsApp while retaining transparent milestone updates inside My Enquiries.",
  },
];

interface HomeShopTrustProps {
  featuredShops: PublicShopCardDto[];
}

export function HomeShopTrustSection({ featuredShops }: HomeShopTrustProps) {
  return (
    <section
      aria-labelledby="home-shop-trust-heading"
      data-home-section="shop-trust"
      className="border-t border-frost-border bg-frost py-16 text-obsidian-ink sm:py-20 lg:py-24 dark:border-white/10 dark:bg-obsidian dark:text-frost"
    >
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
        <div className="mx-auto max-w-2xl text-center">
          <h2
            id="home-shop-trust-heading"
            className="font-display text-3xl font-semibold tracking-tight sm:text-4xl lg:text-5xl"
          >
            Built Around Verified Shop Trust
          </h2>
          <span className="nk-rule nk-rule-center mx-auto mt-4 max-w-xs" aria-hidden="true" />
          <p className="mt-4 text-sm leading-relaxed text-obsidian-muted sm:text-base dark:text-frost-muted">
            From selecting an approved local retailer to tracking your enquiry milestones, every
            stage reflects verified platform workflows.
          </p>
        </div>

        <div className="mt-10 overflow-hidden rounded-2xl border border-frost-border bg-frost-surface shadow-xs lg:mt-12 dark:border-white/10 dark:bg-obsidian-panel dark:shadow-none">
          <div className="grid grid-cols-1 divide-y divide-frost-border lg:grid-cols-5 lg:divide-x lg:divide-y-0 dark:divide-white/10">
            {TRUST_STAGES.map((item) => (
              <article
                key={item.step}
                data-motion="trust-stage"
                className="flex flex-col justify-between gap-4 p-6"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-ember dark:text-ember-soft">
                      Stage {item.step}
                    </span>
                    <ShieldCheck
                      className="h-4 w-4 text-ember dark:text-ember-bright"
                      aria-hidden="true"
                    />
                  </div>
                  <h3 className="font-display text-lg font-semibold">{item.highlight}</h3>
                  <p className="text-sm leading-relaxed text-obsidian-muted dark:text-frost-muted">
                    {item.detail}
                  </p>
                </div>
                <p className="text-xs font-medium text-ember dark:text-ember-soft">{item.label}</p>
              </article>
            ))}
          </div>
        </div>

        {featuredShops.length > 0 ? (
          <div className="mt-8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-display text-xl font-semibold">Participating Approved Shops</h3>
              <Link
                href="/shops"
                className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-ember hover:text-ember-hover dark:text-ember-soft dark:hover:text-white"
              >
                <span>View All Approved Shops</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {featuredShops.map((shop) => (
                <Link
                  key={shop.id}
                  href={`/shops/${shop.slug}`}
                  className="group flex flex-col justify-between gap-3 rounded-xl border border-frost-border bg-frost-surface p-5 shadow-xs transition-colors hover:border-ember motion-reduce:transition-none dark:border-white/10 dark:bg-obsidian-panel dark:shadow-none dark:hover:border-ember-bright/70"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-frost-border bg-frost px-2.5 py-0.5 text-xs font-medium text-ember dark:border-white/15 dark:bg-obsidian-surface dark:text-ember-soft">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Approved
                      </span>
                      <Store
                        className="h-4 w-4 text-obsidian-muted dark:text-frost-subtle"
                        aria-hidden="true"
                      />
                    </div>
                    <h4 className="font-display text-base font-semibold group-hover:text-ember dark:group-hover:text-ember-soft">
                      {shop.name}
                    </h4>
                    <p className="inline-flex items-center gap-1 text-xs text-obsidian-muted dark:text-frost-muted">
                      <MapPin
                        className="h-3.5 w-3.5 text-ember dark:text-ember-bright"
                        aria-hidden="true"
                      />
                      <span>
                        {shop.city}, {shop.state}
                      </span>
                    </p>
                  </div>
                  <div className="border-t border-frost-border pt-3 text-xs text-obsidian-muted dark:border-white/10 dark:text-frost-muted">
                    {shop.availablePartsCount} available catalog parts &middot; Inspect profile
                  </div>
                </Link>
              ))}
            </div>
          </div>
        ) : (
          <div className="mt-8 flex flex-col items-center justify-between gap-4 rounded-xl border border-frost-border bg-frost-surface p-6 shadow-xs sm:flex-row dark:border-white/10 dark:bg-obsidian-panel dark:shadow-none">
            <div className="space-y-1 text-center sm:text-left">
              <p className="font-display text-base font-semibold">
                Find an Approved Shop Before or After Configuring
              </p>
              <p className="text-sm text-obsidian-muted dark:text-frost-muted">
                Browse participating computer retailers, check store fulfillment modes, and pick
                your preferred builder partner.
              </p>
            </div>
            <Link
              href="/shops"
              className="nk-cut nk-cut-sm inline-flex min-h-11 shrink-0 items-center gap-2 bg-ember px-6 text-sm font-semibold text-white transition-colors hover:bg-ember-hover motion-reduce:transition-none"
            >
              <span>Discover Approved Shops</span>
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
