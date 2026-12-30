import { srcSet } from "@/lib/img"
import { BlobMorph } from "@/components/fx"
import { Clock } from "@phosphor-icons/react"
import { site } from "../site.config"
import { scheduleToday } from "./today"

export function Hero() {
  const photo = site.photos.hero
  const today = scheduleToday(new Date())
  return (
    <section id="top" aria-labelledby="hero-title" className="relative overflow-hidden">
      <div className="mx-auto max-w-[1360px] px-5 pb-16 pt-8 md:px-10 md:pb-24 md:pt-10">
        <div className="flex flex-wrap items-center justify-between gap-3 text-[15px]">
          <p className="font-medium">{site.hero.kicker}</p>
          <p className="inline-flex items-center gap-2 rounded-full border-2 border-[var(--plum)] bg-[var(--paper)] px-4 py-1.5 text-sm font-medium">
            <Clock size={16} weight="bold" aria-hidden="true" />
            {today}
          </p>
        </div>

        <h1 id="hero-title" className="plume-display relative z-10 mt-8 text-[clamp(4.1rem,12.6vw,12rem)] text-[var(--plum)] md:mt-6">
          <span className="block">{site.hero.headline[0]}</span>
          <span className="block md:text-right">{site.hero.headline[1]}</span>
        </h1>

        <div className="mt-8 grid gap-10 md:mt-0 md:grid-cols-12 md:items-start">
          <div className="relative z-10 flex flex-col gap-6 md:order-2 md:col-span-5 md:col-start-8 md:pt-10">
            <p className="max-w-[30rem] text-lg leading-relaxed md:text-xl">{site.hero.lede}</p>
            <div className="flex flex-wrap gap-3">
              {site.features.booking && (
                <a href="#booking" className="plume-focus sticker inline-flex h-14 items-center rounded-full bg-[var(--butter)] px-7 text-lg font-semibold transition-transform hover:-translate-y-0.5">
                  Book a chair
                </a>
              )}
              {site.features.services && (
                <a href="#services" className="plume-focus inline-flex h-14 items-center rounded-full border-2 border-[var(--plum)] px-7 text-lg font-semibold transition-colors hover:bg-[var(--paper)]">
                  See the menu
                </a>
              )}
            </div>
          </div>

          <div className="relative md:order-1 md:col-span-7 md:col-start-1 md:row-start-1 md:-mt-[2vw]">
            <div className="pointer-events-none absolute -left-[8%] -top-[12%] w-[58%]" aria-hidden="true">
              <BlobMorph seed={5} />
            </div>
            <div className="relative aspect-[3/2] w-full max-w-[720px] md:w-[88%]">
              <img
                src={photo.src}
                srcSet={srcSet(photo.src)}
                sizes="(min-width: 768px) 52vw, 100vw"
                alt={photo.alt}
                width={1536}
                height={1024}
                fetchPriority="high"
                loading="eager"
                decoding="async"
                className="blob-a h-full w-full border-[3px] border-[var(--plum)] object-cover"
              />
              <p className="sticker absolute -left-2 bottom-[6%] grid h-28 w-28 -rotate-12 place-items-center rounded-full bg-[var(--butter)] p-3 text-center text-[15px] font-semibold leading-tight md:-right-10 md:left-auto md:h-36 md:w-36 md:text-lg">
                {site.hero.stickers.walkIns}
              </p>
              <p className="sticker absolute left-[10%] top-[6%] -rotate-6 md:left-auto md:right-[14%] md:top-[2%] rounded-full bg-[var(--berry)] px-4 py-2 text-[15px] font-semibold text-[var(--paper)] md:text-base">
                {site.hero.stickers.from}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
