import { HomeVisualizerShowcaseClient } from "@/components/customer/home/home-visualizer-showcase-client";

export function HomeVisualizerSection() {
  return (
    <section
      aria-labelledby="home-visualizer-heading"
      data-home-section="visualizer-showcase"
      className="scroll-mt-20 bg-obsidian pb-16 pt-8 text-frost sm:pb-24 sm:pt-12"
    >
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
        <div className="mx-auto max-w-2xl text-center">
          <h2
            id="home-visualizer-heading"
            className="font-display text-3xl font-semibold tracking-tight text-frost sm:text-4xl lg:text-5xl"
          >
            Inside Every Custom Build
          </h2>
          <span className="nk-rule nk-rule-center mx-auto mt-4 max-w-xs" aria-hidden="true" />
          <p className="mt-4 text-sm leading-relaxed text-frost-muted sm:text-base">
            Inspect physical component relationships in 3D or 2D schematic view before you commit
            your final build list to a local shop.
          </p>
        </div>

        <HomeVisualizerShowcaseClient />
      </div>
    </section>
  );
}
