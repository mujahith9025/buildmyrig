"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Plus, X } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

interface WorkflowStep {
  number: string;
  title: string;
  description: string;
  ctaHref: string;
  ctaLabel: string;
}

const WORKFLOW_STEPS: readonly WorkflowStep[] = [
  {
    number: "01",
    title: "Select a Verified Local Shop",
    description:
      "Discover admin-approved computer retailers by city and fulfillment mode so every subsequent part shows stock status for the actual store you plan to contact.",
    ctaHref: "/shops",
    ctaLabel: "Browse Approved Shops",
  },
  {
    number: "02",
    title: "Choose Parts Category by Category",
    description:
      "Assemble CPUs, motherboards, DDR memory, storage, graphics cards, cooling, cases, and power supplies from structured catalogue specifications across 18 categories.",
    ctaHref: "/components",
    ctaLabel: "Explore Catalogue",
  },
  {
    number: "03",
    title: "Review Automated Compatibility & PSU Headroom",
    description:
      "BuildMyRig runs deterministic hardware checks for CPU socket match, RAM type, chassis length clearances, and wattage headroom: returning Compatible, Incompatible, or Needs Review.",
    ctaHref: "/builder",
    ctaLabel: "Open PC Builder",
  },
  {
    number: "04",
    title: "Save Builds, Inspect 3D & Compare Specs",
    description:
      "Save configurations to your customer account, inspect physical layouts inside the 3D visualizer or 2D schematic view, and compare hardware specs side by side.",
    ctaHref: "/visualizer",
    ctaLabel: "Open 3D Visualizer",
  },
  {
    number: "05",
    title: "Submit Enquiry Snapshot & Open WhatsApp",
    description:
      "Create a tracked enquiry snapshot in BuildMyRig, then open a pre-formatted WhatsApp Click-to-Chat draft with your selected shop, only counted as sent when you press send.",
    ctaHref: "/my-enquiries",
    ctaLabel: "View My Enquiries",
  },
];

export function HomeHowItWorksSection() {
  const [openIndex, setOpenIndex] = useState<number>(0);

  return (
    <section
      aria-labelledby="home-how-it-works-heading"
      data-home-section="how-it-works"
      className="border-t border-frost-border bg-frost py-16 text-obsidian-ink sm:py-20 lg:py-24 dark:border-white/10 dark:bg-obsidian-panel dark:text-frost"
    >
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <h2
                id="home-how-it-works-heading"
                className="font-display text-3xl font-semibold tracking-tight sm:text-4xl lg:text-5xl"
              >
                How It Works
              </h2>
              <ArrowRight
                className="h-7 w-7 text-ember sm:h-8 sm:w-8 dark:text-ember-bright"
                aria-hidden="true"
              />
            </div>
            <span className="nk-rule max-w-xs" aria-hidden="true" />
          </div>

          <Link
            href="/builder"
            className="nk-cut nk-cut-sm inline-flex min-h-11 items-center gap-2 bg-ember px-5 text-sm font-semibold text-white transition-colors hover:bg-ember-hover motion-reduce:transition-none"
          >
            <span>Start Configuring</span>
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-10 grid items-start gap-8 lg:mt-12 lg:grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)] lg:gap-12">
          <div
            data-motion="section-panel"
            className="nk-cut nk-cut-lg bmr-frost-stage-shadow overflow-hidden border border-frost-border bg-obsidian-panel dark:border-white/10"
          >
            <div className="relative aspect-square w-full">
              <Image
                src="/images/home/how-it-works-rig.jpg"
                alt="Architectural exploded view of core custom PC modules including motherboard, GPU, dual RAM sticks, M.2 NVMe SSD, CPU cooler, and PSU"
                width={1024}
                height={1024}
                sizes="(min-width: 1024px) 40vw, 92vw"
                className="h-full w-full object-cover object-center"
              />
            </div>
            <div className="border-t border-white/10 bg-obsidian-surface px-6 py-4 text-frost">
              <p className="font-mono text-xs font-medium text-ember-soft">
                Verified Modular Pipeline
              </p>
              <p className="mt-1 text-sm text-frost-muted">
                Every selected component carries deterministic rule attributes before shop enquiry
                handoff.
              </p>
            </div>
          </div>

          <div
            data-motion="section-panel"
            className="divide-y divide-frost-border border-y border-frost-border dark:divide-white/10 dark:border-white/10"
          >
            {WORKFLOW_STEPS.map((step, index) => {
              const isOpen = openIndex === index;
              const panelId = `how-it-works-panel-${step.number}`;
              const buttonId = `how-it-works-trigger-${step.number}`;

              return (
                <div key={step.number} className="py-1">
                  <button
                    id={buttonId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenIndex(isOpen ? -1 : index)}
                    className="flex min-h-[60px] w-full items-center justify-between gap-4 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none"
                  >
                    <div className="flex items-baseline gap-4">
                      <span className="font-mono text-sm font-semibold text-ember dark:text-ember-soft">
                        {step.number}.
                      </span>
                      <span className="font-display text-lg font-semibold sm:text-xl">
                        {step.title}
                      </span>
                    </div>

                    <span
                      aria-hidden="true"
                      className={cn(
                        "flex h-9 w-9 shrink-0 items-center justify-center rounded-md border transition-colors motion-reduce:transition-none",
                        isOpen
                          ? "border-obsidian bg-obsidian text-white dark:border-ember-bright dark:bg-ember dark:text-white"
                          : "border-frost-border-strong bg-frost-surface text-obsidian-ink dark:border-white/20 dark:bg-obsidian-surface dark:text-frost",
                      )}
                    >
                      {isOpen ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                    </span>
                  </button>

                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={buttonId}
                    hidden={!isOpen}
                    className="pb-5 pl-9 pr-2"
                  >
                    <p className="text-sm leading-relaxed text-obsidian-muted sm:text-base dark:text-frost-muted">
                      {step.description}
                    </p>
                    <div className="mt-3">
                      <Link
                        href={step.ctaHref}
                        className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-ember hover:underline dark:text-ember-soft"
                      >
                        <span>{step.ctaLabel}</span>
                        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
