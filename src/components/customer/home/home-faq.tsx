"use client";

import Link from "next/link";
import { ArrowUpRight, Plus, X } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

const FAQ_ITEMS: readonly FaqItem[] = [
  {
    id: "pricing",
    question: "Why doesn't BuildMyRig display component prices online?",
    answer:
      "BuildMyRig keeps commercial quotations private between customers and local shops. PC hardware rates shift daily and shops tailor bundles based on availability and service options, so exact quotes are shared directly after you submit your specification.",
  },
  {
    id: "stock",
    question: "Can I configure a PC if my selected shop is missing a part in stock?",
    answer:
      "Yes. Component listings surface each shop's actual availability state (such as Available, Out of Stock, or Not Stocked) and you can still prepare your build, save drafts, or ask your chosen shop for alternatives or sourcing timelines.",
  },
  {
    id: "compatibility",
    question: "How does the hardware compatibility checker work?",
    answer:
      "The compatibility engine evaluates structured master catalogue attributes across sockets, RAM standards, motherboard form factors, cabinet GPU clearances, cooler heights, and estimated wattage headroom, flagging Compatible, Incompatible, or Needs Review when specs need confirmation.",
  },
  {
    id: "whatsapp",
    question: "Does clicking the WhatsApp button automatically submit or confirm my order?",
    answer:
      "No. BuildMyRig creates and saves your structured enquiry snapshot first, then opens a pre-formatted WhatsApp Click-to-Chat draft so you can review and send it manually. Opening WhatsApp never marks an enquiry as confirmed or contacted by itself.",
  },
  {
    id: "account",
    question: "Do I need an account to configure or preview a custom build?",
    answer:
      "You can search parts, explore shops, assemble builds interactively, and open the 3D showcase publicly without registering. Signing in lets you save builds across sessions, compare saved configurations, and track enquiry status updates.",
  },
  {
    id: "shops",
    question: "How do local computer shops join BuildMyRig?",
    answer:
      "Local retailers apply through the Shop Application portal. Super administrators verify business details and approve accounts before shops appear publicly or receive customer enquiries.",
  },
];

export function HomeFaqSection() {
  const [activeId, setActiveId] = useState<string>(FAQ_ITEMS[0]?.id ?? "pricing");

  return (
    <section
      aria-labelledby="home-faq-heading"
      data-home-section="faq"
      className="border-t border-frost-border bg-frost py-16 text-obsidian-ink sm:py-20 lg:py-24 dark:border-white/10 dark:bg-obsidian-panel dark:text-frost"
    >
      <div className="mx-auto grid max-w-[1360px] gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-10">
        <div data-motion="section-panel" className="space-y-5 lg:col-span-4">
          <div className="space-y-3">
            <h2
              id="home-faq-heading"
              className="font-display text-3xl font-semibold tracking-tight sm:text-4xl lg:text-5xl"
            >
              FAQ
            </h2>
            <span className="nk-rule max-w-[140px]" aria-hidden="true" />
          </div>

          <p className="text-sm leading-relaxed text-obsidian-muted sm:text-base dark:text-frost-muted">
            Clear answers about shop verification, hardware compatibility rules, private quotations,
            and WhatsApp enquiry handoff.
          </p>

          <div className="pt-2">
            <Link
              href="/shops"
              className="nk-cut nk-cut-sm inline-flex min-h-11 items-center gap-2 bg-ember px-6 text-sm font-semibold text-white transition-colors hover:bg-ember-hover motion-reduce:transition-none"
            >
              <span>Explore Approved Shops</span>
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div data-motion="section-panel" className="lg:col-span-8">
          <div className="bmr-frost-card-shadow divide-y divide-frost-border overflow-hidden rounded-xl border border-frost-border bg-frost-surface dark:divide-white/10 dark:border-white/10 dark:bg-obsidian-surface">
            {FAQ_ITEMS.map((item) => {
              const isOpen = activeId === item.id;
              const triggerId = `home-faq-trigger-${item.id}`;
              const contentId = `home-faq-answer-${item.id}`;

              return (
                <div
                  key={item.id}
                  className={cn(
                    "border-l-[3px] transition-colors motion-reduce:transition-none",
                    isOpen ? "border-l-ember dark:border-l-ember-bright" : "border-l-transparent",
                  )}
                >
                  <h3>
                    <button
                      id={triggerId}
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={contentId}
                      onClick={() => setActiveId(isOpen ? "" : item.id)}
                      className="flex min-h-[60px] w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-frost/60 focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none sm:px-6 dark:hover:bg-white/[0.03]"
                    >
                      <span className="font-display text-base font-semibold sm:text-lg">
                        {item.question}
                      </span>
                      <span
                        aria-hidden="true"
                        className={cn(
                          "flex h-9 w-9 shrink-0 items-center justify-center rounded-md border transition-colors motion-reduce:transition-none",
                          isOpen
                            ? "border-obsidian bg-obsidian text-white dark:border-ember-bright dark:bg-ember dark:text-white"
                            : "border-frost-border-strong bg-frost text-obsidian-ink dark:border-white/20 dark:bg-obsidian-elevated dark:text-frost",
                        )}
                      >
                        {isOpen ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                      </span>
                    </button>
                  </h3>

                  <div
                    id={contentId}
                    role="region"
                    aria-labelledby={triggerId}
                    hidden={!isOpen}
                    className="px-5 pb-5 pr-12 text-sm leading-relaxed text-obsidian-muted sm:px-6 sm:text-base dark:text-frost-muted"
                  >
                    {item.answer}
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
