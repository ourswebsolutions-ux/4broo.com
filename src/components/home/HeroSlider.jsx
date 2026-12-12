"use client";

import { getImageProps } from "next/image";
import { useEffect, useState } from "react";
import { useSlider } from "@/components/product/useSlider";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { useDirection, useT } from "@/i18n/I18nProvider";
import { cn } from "@/utils/cn";

const INTERVAL_MS = 6500;

/** Art-directed <picture>: landscape crop from 768px, portrait crop on phones. */
function SlidePicture({ image, priority }) {
  const common = { alt: image.alt, sizes: "100vw", ...(priority ? { fetchPriority: "high", loading: "eager" } : { loading: "lazy" }) };
  const {
    props: { srcSet: desktopSrcSet },
  } = getImageProps({ ...common, ...image.desktop });
  const {
    props: { srcSet: mobileSrcSet, ...imageProps },
  } = getImageProps({ ...common, ...image.mobile });
  return (
    <picture className="absolute inset-0 -z-10 block">
      <source media="(min-width: 768px)" srcSet={desktopSrcSet} />
      <source srcSet={mobileSrcSet} />
      {/* eslint-disable-next-line jsx-a11y/alt-text -- alt is supplied via getImageProps */}
      <img {...imageProps} className="absolute inset-0 size-full object-cover" style={{ objectPosition: image.position ?? "50% 40%" }} />
    </picture>
  );
}

/**
 * Homepage promotional slider. Auto-advances every 6.5 s, pauses while hovered,
 * focused, in a background tab or when the visitor presses Pause (WCAG 2.2.2), and
 * does not auto-advance at all with prefers-reduced-motion. Arrows, dots, touch swipe
 * and ←/→ keys; inactive slides are inert so keyboard focus stays on the visible one.
 *
 * @param {{ slides: Array<{ id: string, eyebrow: string, title: string, text: string, cta: { label: string, href: string }, image: object }> }} props
 */
export function HeroSlider({ slides }) {
  const t = useT();
  const dir = useDirection();
  const count = slides.length;
  const { index, goTo, next, prev, onKeyDown, swipeHandlers } = useSlider(count, { dir });
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(query.matches);
    update();
    query.addEventListener("change", update);
    const onVisibility = () => setHidden(document.visibilityState === "hidden");
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      query.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const running = count > 1 && !paused && !hovered && !focused && !reducedMotion && !hidden;

  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(next, INTERVAL_MS);
    return () => clearTimeout(timer);
  }, [running, next, index]);

  if (!count) return null;

  return (
    <section
      aria-roledescription="carousel"
      aria-label={t("hero.label")}
      className="relative isolate overflow-hidden bg-ink text-paper"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && setFocused(false)}
      onKeyDown={onKeyDown}
    >
      <div {...swipeHandlers} className="relative h-[min(78svh,36rem)] touch-pan-y sm:h-[min(70svh,38rem)] lg:h-[min(72svh,42rem)]">
        {slides.map((slide, position) => {
          const active = position === index;
          return (
            <div
              key={slide.id}
              role="group"
              aria-roledescription="slide"
              aria-label={t("hero.slideOf", { index: position + 1, total: count })}
              aria-hidden={!active}
              inert={!active}
              className={cn(
                "absolute inset-0 isolate flex items-end transition-opacity duration-700 ease-(--ease-luxe) motion-reduce:transition-none",
                active ? "z-10 opacity-100" : "z-0 opacity-0",
              )}
            >
              <SlidePicture image={slide.image} priority={position === 0} />
              {/* Legibility: darker at the text side only. */}
              <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-ink/80 via-ink/30 to-ink/5 md:bg-gradient-to-r md:from-ink/75 md:via-ink/35 md:to-transparent rtl:md:bg-gradient-to-l" />
              <div className="container-page w-full pb-20 pt-24 sm:pb-24">
                <div className="flex max-w-xl flex-col gap-4 sm:gap-5">
                  <p className="eyebrow text-gold">{slide.eyebrow}</p>
                  {position === 0 ? (
                    <h1 className="headline text-[2.25rem] leading-[1.05] sm:text-[3rem] lg:text-[3.75rem] [text-wrap:balance]">{slide.title}</h1>
                  ) : (
                    <h2 className="headline text-[2.25rem] leading-[1.05] sm:text-[3rem] lg:text-[3.75rem] [text-wrap:balance]">{slide.title}</h2>
                  )}
                  <p className="max-w-md text-[0.9375rem] leading-relaxed text-paper/85">{slide.text}</p>
                  <div className="pt-2">
                    <Button href={slide.cta.href} variant="gold" size="lg" arrow>
                      {slide.cta.label}
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {count > 1 ? (
        <div className="container-page pointer-events-none absolute inset-x-0 bottom-5 z-20 flex items-center justify-between gap-4">
          <div className="pointer-events-auto flex items-center gap-1">
            {slides.map((slide, position) => (
              <button
                key={slide.id}
                type="button"
                onClick={() => goTo(position)}
                aria-label={t("hero.goTo", { index: position + 1 })}
                aria-current={position === index ? "true" : undefined}
                className="group/dot grid h-11 w-8 place-items-center"
              >
                <span className={cn("h-0.5 transition-[width,background-color] duration-500", position === index ? "w-7 bg-gold" : "w-4 bg-paper/50 group-hover/dot:bg-paper")} />
              </button>
            ))}
          </div>
          <div className="pointer-events-auto flex items-center gap-1">
            <button
              type="button"
              onClick={() => setPaused((value) => !value)}
              aria-label={paused ? t("hero.play") : t("hero.pause")}
              className="grid size-11 place-items-center text-paper/80 transition-colors hover:text-paper"
            >
              {paused ? (
                <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4">
                  <path d="M7 5v14l12-7z" fill="currentColor" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4">
                  <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor" />
                </svg>
              )}
            </button>
            <button type="button" onClick={prev} aria-label={t("hero.previous")} className="grid size-11 place-items-center border border-paper/40 text-paper transition-colors hover:border-paper hover:bg-paper hover:text-ink">
              <Icon name="chevronRight" className="size-4 -scale-x-100 rtl:scale-x-100" />
            </button>
            <button type="button" onClick={next} aria-label={t("hero.next")} className="grid size-11 place-items-center border border-paper/40 text-paper transition-colors hover:border-paper hover:bg-paper hover:text-ink">
              <Icon name="chevronRight" className="size-4 rtl:-scale-x-100" />
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
