import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Box, Code2, Cpu, Film, Gamepad2, Radio } from "lucide-react";
import { PC_BUILD_PURPOSE_LABELS, type PcBuildPurpose } from "@/lib/builder/selection-rules";

interface WorkloadCardSpec {
  purpose: PcBuildPurpose;
  shortTitle: string;
  imageSrc: string;
  imageAlt: string;
  hardwareFocus: string;
  href: string;
  icon: typeof Gamepad2;
}

const WORKLOAD_CARDS: readonly WorkloadCardSpec[] = [
  {
    purpose: "GAMING",
    shortTitle: PC_BUILD_PURPOSE_LABELS.GAMING,
    imageSrc: "/images/home/workload-gaming.jpg",
    imageAlt: "High-framerate gaming GPU and braided cables lit in obsidian and warm ember orange",
    hardwareFocus: "GPU frame pacing, cooling airflow & fast DDR5",
    href: "/builder?purpose=GAMING",
    icon: Gamepad2,
  },
  {
    purpose: "STREAMING",
    shortTitle: PC_BUILD_PURPOSE_LABELS.STREAMING,
    imageSrc: "/images/home/workload-streaming.jpg",
    imageAlt: "Studio broadcast microphone beside a tempered glass streaming PC chassis",
    hardwareFocus: "Dual-encode GPU, low-noise fans & multi-core CPU",
    href: "/builder?purpose=STREAMING",
    icon: Radio,
  },
  {
    purpose: "VIDEO_EDITING",
    shortTitle: PC_BUILD_PURPOSE_LABELS.VIDEO_EDITING,
    imageSrc: "/images/home/workload-video-editing.jpg",
    imageAlt: "Precision graphics card and anodized NVMe heatsink on a dark motherboard",
    hardwareFocus: "NVMe scratch arrays, VRAM capacity & color accuracy",
    href: "/builder?purpose=VIDEO_EDITING",
    icon: Film,
  },
  {
    purpose: "RENDERING_3D",
    shortTitle: PC_BUILD_PURPOSE_LABELS.RENDERING_3D,
    imageSrc: "/images/home/workload-rendering.jpg",
    imageAlt: "Multi-DIMM memory banks beside dark tower heatsink fins inside a workstation PC",
    hardwareFocus: "Multi-thread compute, sustained VRM & high PSU headroom",
    href: "/builder?purpose=RENDERING_3D",
    icon: Box,
  },
  {
    purpose: "PROGRAMMING_DEV",
    shortTitle: PC_BUILD_PURPOSE_LABELS.PROGRAMMING_DEV,
    imageSrc: "/images/home/workload-dev.jpg",
    imageAlt: "Compact matte-black developer desktop workstation beside mechanical keyboard",
    hardwareFocus: "High memory headroom, fast builds & multi-display I/O",
    href: "/builder?purpose=PROGRAMMING_DEV",
    icon: Code2,
  },
  {
    purpose: "OFFICE_PRODUCTIVITY",
    shortTitle: PC_BUILD_PURPOSE_LABELS.OFFICE_PRODUCTIVITY,
    imageSrc: "/images/home/workload-office.jpg",
    imageAlt: "Clean minimalist brushed-aluminum productivity tower on obsidian ground",
    hardwareFocus: "Cool quiet acoustics, compact chassis & reliable storage",
    href: "/builder?purpose=OFFICE_PRODUCTIVITY",
    icon: Cpu,
  },
];

export function HomeWorkloadExplorer({ activeCategoryCount }: { activeCategoryCount: number }) {
  return (
    <section
      aria-labelledby="home-workload-heading"
      data-home-section="workload-explorer"
      className="bg-obsidian-black py-16 text-frost sm:py-20 lg:py-24"
    >
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
        <div className="mx-auto max-w-2xl text-center">
          <h2
            id="home-workload-heading"
            className="font-display text-3xl font-semibold tracking-tight text-frost sm:text-4xl lg:text-5xl"
          >
            Explore by What You Do
          </h2>
          <span className="nk-rule nk-rule-center mx-auto mt-4 max-w-xs" aria-hidden="true" />
          <p className="mt-4 text-sm leading-relaxed text-frost-muted sm:text-base">
            Start from a supported BuildMyRig workload
            {activeCategoryCount > 0
              ? ` across ${activeCategoryCount} hardware categories`
              : ""}{" "}
            and match components against verified compatibility rules.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:mt-12 lg:grid-cols-6 lg:gap-3.5">
          {WORKLOAD_CARDS.map((card, index) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.purpose}
                href={card.href}
                data-motion="workload-card"
                className="group relative flex min-h-[260px] flex-col justify-end overflow-hidden rounded-xl border border-white/10 bg-obsidian-panel p-4 transition-transform duration-200 hover:-translate-y-1 hover:border-ember-bright/70 focus-visible:outline-2 focus-visible:outline-ember-bright motion-reduce:transition-none motion-reduce:hover:translate-y-0 lg:min-h-[390px]"
              >
                <Image
                  src={card.imageSrc}
                  alt={card.imageAlt}
                  width={864}
                  height={1152}
                  sizes="(min-width: 1024px) 16vw, (min-width: 768px) 31vw, (min-width: 640px) 46vw, 92vw"
                  className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-black via-black/65 to-black/20 transition-opacity group-hover:via-black/55 motion-reduce:transition-none"
                />

                <div className="relative z-10 flex items-center justify-between gap-2 pb-2 font-mono text-xs text-ember-soft">
                  <span>0{index + 1}</span>
                  <Icon className="h-4 w-4 text-ember-bright" aria-hidden="true" />
                </div>

                <div className="relative z-10 space-y-1.5">
                  <h3 className="font-display text-lg font-semibold leading-snug text-frost">
                    {card.shortTitle}
                  </h3>
                  <p className="text-xs leading-relaxed text-frost-muted">{card.hardwareFocus}</p>
                </div>

                <div className="relative z-10 mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-ember-soft transition-colors group-hover:text-white motion-reduce:transition-none">
                  <span>Configure</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </div>
              </Link>
            );
          })}
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/components"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/15 bg-obsidian-panel px-5 text-sm font-medium text-frost transition-colors hover:border-ember-bright/70 hover:text-ember-soft motion-reduce:transition-none"
          >
            <span>Browse Full Component Catalogue</span>
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            href="/compare"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/15 bg-transparent px-5 text-sm font-medium text-frost-muted transition-colors hover:border-white/35 hover:text-white motion-reduce:transition-none"
          >
            <span>Compare Specifications</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
