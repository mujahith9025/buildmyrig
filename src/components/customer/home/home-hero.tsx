import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Search, Store } from "lucide-react";

export function HomeHero() {
  return (
    <section
      aria-labelledby="home-hero-heading"
      data-home-section="hero"
      className="relative overflow-hidden bg-obsidian text-frost"
    >
      <div
        data-motion="hero-glow"
        aria-hidden="true"
        className="bmr-hero-glow-top pointer-events-none absolute -top-24 right-[-10%] h-[460px] w-[460px] rounded-full blur-2xl sm:h-[580px] sm:w-[580px]"
      />
      <div
        aria-hidden="true"
        className="bmr-hero-glow-ambient pointer-events-none absolute bottom-0 left-[-6%] h-[320px] w-[320px] rounded-full"
      />

      <div className="relative mx-auto grid max-w-[1360px] items-center gap-10 px-4 pb-16 pt-10 sm:px-6 sm:pb-20 sm:pt-14 lg:min-h-[calc(100svh-4.5rem)] lg:grid-cols-[minmax(0,1.06fr)_minmax(0,0.94fr)] lg:gap-12 lg:px-10 lg:py-16">
        <div className="space-y-6">
          <div className="inline-flex min-h-8 items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-3.5 py-1 text-xs font-medium text-ember-soft">
            <span className="h-1.5 w-1.5 rounded-full bg-ember-bright" aria-hidden="true" />
            Custom PC Platform &middot; Verified Local Shops
          </div>

          <h1
            id="home-hero-heading"
            data-motion="hero-item"
            className="font-display text-4xl font-semibold tracking-tight text-frost sm:text-5xl lg:text-[4.15rem] lg:leading-[1.04]"
          >
            Build Your <span className="text-ember-bright">Custom PC</span>
            <span className="mt-2 block text-xl font-medium tracking-normal text-frost-muted sm:text-2xl lg:text-[1.65rem]">
              with Verified Local Shops
            </span>
          </h1>

          <p
            data-motion="hero-item"
            className="max-w-xl text-base leading-relaxed text-frost-muted sm:text-lg"
          >
            Configure every part with automated socket, dimension, and PSU wattage verification.
            Compare stock availability at approved local computer shops and send your build sheet
            directly on WhatsApp, with zero public markups.
          </p>

          <div data-motion="hero-item" className="flex flex-wrap items-center gap-3.5 pt-1">
            <Link
              href="/builder"
              className="bmr-cta-glow group inline-flex min-h-12 items-center gap-3 rounded-full bg-ember py-2 pl-6 pr-2.5 text-sm font-semibold text-white transition-colors hover:bg-ember-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember-bright motion-reduce:transition-none"
            >
              <span>Build Now</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-ember transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0 motion-reduce:group-hover:translate-y-0">
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </span>
            </Link>

            <Link
              href="/shops"
              className="bmr-pill-glow inline-flex min-h-12 items-center gap-3 rounded-full border border-ember-bright/70 bg-obsidian-surface/90 py-2 pl-5 pr-2.5 text-sm font-semibold text-frost transition-colors hover:border-ember-soft hover:bg-obsidian-elevated motion-reduce:transition-none"
            >
              <span>Browse Approved Shops</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-ember-soft">
                <Store className="h-4 w-4" aria-hidden="true" />
              </span>
            </Link>
          </div>

          <form
            action="/search"
            method="get"
            role="search"
            aria-label="Search PC components and shops"
            className="pt-2"
          >
            <label htmlFor="home-component-search" className="sr-only">
              Search components, shops, or models
            </label>
            <div className="flex flex-col gap-2.5 rounded-2xl border border-white/15 bg-obsidian-panel/90 p-2 transition-[border-color,box-shadow] focus-within:border-ember-bright focus-within:ring-2 focus-within:ring-ember-bright/50 sm:flex-row sm:items-center sm:rounded-full sm:pl-4">
              <div className="flex min-w-0 flex-1 items-center gap-2.5 px-2 sm:px-0">
                <Search className="h-4 w-4 shrink-0 text-frost-subtle" aria-hidden="true" />
                <input
                  id="home-component-search"
                  name="q"
                  type="search"
                  placeholder="Search CPUs, GPUs, motherboards, or shops..."
                  className="h-11 w-full min-w-0 rounded-md bg-transparent text-base text-frost placeholder:text-frost-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember-bright sm:text-sm"
                />
              </div>
              <button
                type="submit"
                className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/10 px-5 text-sm font-semibold text-frost transition-colors hover:bg-white/20 motion-reduce:transition-none sm:rounded-full"
              >
                Search Platform
              </button>
            </div>
          </form>
        </div>

        <div
          data-motion="hero-item"
          className="relative mx-auto w-full max-w-[560px] lg:max-w-none"
        >
          <div className="bmr-dark-frame-shadow relative aspect-square w-full overflow-hidden rounded-2xl border border-white/10 bg-obsidian">
            <div
              aria-hidden="true"
              className="bmr-ember-core-glow pointer-events-none absolute inset-0"
            />
            <Image
              src="/images/home/hero-pc-tower.jpg"
              alt="Custom matte-white dual-chamber tempered-glass PC tower illuminated in warm ember and ice white inside a dark studio plinth"
              width={1024}
              height={1024}
              priority
              sizes="(min-width: 1024px) 45vw, 92vw"
              className="relative z-10 h-full w-full object-cover object-center"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
