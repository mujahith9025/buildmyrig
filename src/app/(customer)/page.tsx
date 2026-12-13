import Link from "next/link";
import { ArrowRight, CheckCircle2, Cpu, MessageSquare, ShieldCheck, Store } from "lucide-react";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { isSupabaseConfigured } from "@/lib/env";

const CORE_CATEGORIES = [
  { name: "Processors", spec: "Socket & TDP matched" },
  { name: "Motherboards", spec: "Chipset & RAM slots" },
  { name: "RAM Memory", spec: "DDR generation verified" },
  { name: "Graphics Cards", spec: "Clearance & PSU checked" },
  { name: "SSD & Storage", spec: "NVMe / SATA bays" },
  { name: "Power Supplies", spec: "Estimated wattage headroom" },
];

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Choose an Approved Shop",
    description:
      "Select a verified local computer shop in your service area before configuring parts.",
    icon: Store,
  },
  {
    step: "02",
    title: "Configure & Verify Hardware",
    description:
      "Pick compatible processors, boards, RAM, GPUs, and power supplies with live spec checks.",
    icon: Cpu,
  },
  {
    step: "03",
    title: "Send Build Enquiry on WhatsApp",
    description:
      "Save your configuration snapshot, receive a unique enquiry ID, and continue on WhatsApp.",
    icon: MessageSquare,
  },
];

export default function CustomerHomePage() {
  const supabaseReady = isSupabaseConfigured();

  return (
    <div className="space-y-10">
      <section className="rounded-2xl border border-border bg-surface p-5 sm:p-8">
        <div className="max-w-3xl space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={supabaseReady ? "READY" : "LIVE"} />
            <span className="text-xs font-medium text-muted-foreground">
              Mobile-First Multi-Vendor PC Platform
            </span>
          </div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Build Your Custom PC with Verified Local Shops
          </h1>
          <p className="text-base leading-relaxed text-muted-foreground">
            Compare technical hardware specifications, verify compatibility across core components,
            and send your complete build enquiry directly to your chosen shop via WhatsApp without
            automated price clutter.
          </p>

          <form action="/search" method="get" className="flex flex-col gap-2.5 pt-1 sm:flex-row">
            <label htmlFor="home-component-search" className="sr-only">
              Search processors, motherboards, graphics cards, or shops
            </label>
            <Input
              id="home-component-search"
              name="q"
              type="search"
              placeholder="Search Ryzen, RTX, B650 motherboard, or local shops..."
              className="sm:max-w-md"
            />
            <div className="flex flex-wrap items-center gap-2.5">
              <Button type="submit" size="default">
                Search Platform
              </Button>
              <Button variant="accent" asChild>
                <Link href="/builder">
                  Start Building
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button variant="outline" asChild>
                <Link href="/shops">Browse Shops</Link>
              </Button>
            </div>
          </form>
        </div>
      </section>

      <section aria-labelledby="how-it-works-heading" className="space-y-4">
        <div className="space-y-1">
          <h2 id="how-it-works-heading" className="font-display text-xl font-semibold sm:text-2xl">
            How BuildMyRig Works
          </h2>
          <p className="text-sm text-muted-foreground">
            Three straightforward steps from hardware research to direct shop discussion.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {WORKFLOW_STEPS.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.step}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-primary tabular-nums">
                      STEP {item.step}
                    </span>
                    <Icon className="h-5 w-5 text-accent" aria-hidden="true" />
                  </div>
                  <CardTitle>{item.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {item.description}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="categories-heading" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div className="space-y-1">
            <h2 id="categories-heading" className="font-display text-xl font-semibold sm:text-2xl">
              Core PC Categories
            </h2>
            <p className="text-sm text-muted-foreground">
              18 hardware and peripheral categories across internal parts, cooling, monitors, and
              accessories.
            </p>
          </div>
          <Button variant="outline" size="sm" asChild>
            <Link href="/components">View Catalogue</Link>
          </Button>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {CORE_CATEGORIES.map((category) => (
            <Link
              key={category.name}
              href="/components"
              className="flex min-h-16 items-center justify-between rounded-xl border border-border bg-surface px-4 py-3.5 transition-colors hover:border-border-strong hover:bg-surface-elevated"
            >
              <div>
                <p className="font-display text-sm font-semibold text-foreground">
                  {category.name}
                </p>
                <p className="text-xs text-muted-foreground">{category.spec}</p>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </Link>
          ))}
        </div>
      </section>

      <section aria-label="Commercial privacy guarantee">
        <Card className="border-info-border bg-info-bg/50">
          <CardHeader>
            <div className="flex items-center gap-2 text-primary">
              <ShieldCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
              <CardTitle>Specification-First Transparency</CardTitle>
            </div>
            <CardDescription className="text-secondary-foreground">
              BuildMyRig keeps all shop purchase costs, profit margins, and component prices
              strictly private. Once you submit a verified build enquiry, your chosen shop prepares
              and discusses a tailored quotation directly with you on WhatsApp.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="grid grid-cols-1 gap-2 text-sm text-secondary-foreground sm:grid-cols-2">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                <span>Socket, DDR, length &amp; wattage compatibility checks</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                <span>Unique enquiry snapshot saved before opening WhatsApp</span>
              </li>
            </ul>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
