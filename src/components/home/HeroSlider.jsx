"use client";

import { useEffect, useState } from "react";
import { SmartImage } from "@/components/media/SmartImage";
import { getProductBadges, ProductBadge } from "@/components/product/ProductBadge";
import { ProductPrice } from "@/components/product/ProductPrice";
import { useSlider } from "@/components/product/useSlider";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { useDirection, useT } from "@/i18n/I18nProvider";
import Link from "@/i18n/Link";
import { cn } from "@/utils/cn";

const INTERVAL_MS = 6500;

/** One product: copy on the ink side, the complete 4:5 photo (never cropped from tablet up) on the other. */
function ProductSlide({ product, first }) {
  const t = useT();
  const [image] = product.images;
  // "Sale" / "New" help a shopper decide; internal flags such as "Featured" do not.
  const badge = getProductBadges(product, t).find(({ variant }) => variant === "sale" || variant === "new");
  // "Lace-Up Chukka Boot — Navy" → title + colourway line.
  const [title, ...rest] = product.name.split(" — ");
  const colourway = rest.join(" — ");
  const loading = first ? { loading: "eager", fetchPriority: "high" } : { loading: "lazy" };
  return (
    <>
      {/* Soft wash of the product's own colours behind the copy (decorative). */}
      <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden">
        <SmartImage src={image.src} alt="" fill sizes="64px" loading={loading.loading} className="scale-125 object-cover opacity-35 blur-3xl" />
        <div className="absolute inset-0 bg-ink/60" />
      </div>
      <div className="flex h-full flex-col md:container-page md:flex-row-reverse md:items-center md:justify-between md:gap-10 lg:gap-16">
        <Link href={product.href} tabIndex={-1} aria-hidden="true" className="relative block aspect-square w-full shrink-0 overflow-hidden bg-bone md:aspect-[4/5] md:h-[30rem] md:w-auto lg:h-[38rem]">
          <SmartImage src={image.src} alt="" fill sizes="(min-width: 1024px) 31rem, (min-width: 768px) 24rem, 100vw" className="object-cover object-[50%_30%]" {...loading} />
        </Link>
        <div className="flex w-full min-w-0 flex-1 flex-col items-start gap-3 px-[clamp(1rem,4vw,3.5rem)] pb-20 pt-6 md:max-w-xl md:gap-5 md:px-0 md:pb-24 md:pt-10">
          <div className="flex flex-wrap items-center gap-3">
            {badge ? <ProductBadge variant={badge.variant}>{badge.label}</ProductBadge> : null}
            {product.category ? <p className="eyebrow text-gold">{product.category.name}</p> : null}
          </div>
          <h2 className="headline text-[1.75rem] leading-[1.1] [text-wrap:balance] md:text-[2.125rem] lg:text-[3.25rem]">
            <span className="line-clamp-3">{title}</span>
            {colourway ? <span className="mt-2 block text-[0.55em] text-mist">{colourway}</span> : null}
          </h2>
          {product.shortDescription ? <p className="line-clamp-2 max-w-md text-sm leading-relaxed text-paper/85 md:line-clamp-3 md:text-[0.9375rem]">{product.shortDescription}</p> : null}
          <ProductPrice price={product.price} size="lg" tone="dark" />
          <div className="flex flex-wrap items-center gap-x-6 pt-1">
            <Button href={product.href} variant="gold" size="lg" arrow className="max-md:h-12 max-md:px-7">
              {t("hero.shopNow")}
            </Button>
            {product.category ? (
              <Button href={`/collections/${product.category.slug}`} variant="link-light" className="max-md:hidden">
                {t("hero.viewCategory", { category: product.category.name })}
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    </>
  );
}

/**
 * Homepage banner: one slide per in-stock product (getHeroProducts). Auto-advances every 6.5 s, pauses while hovered,
 * focused, in a background tab or when the visitor presses Pause (WCAG 2.2.2), and
 * does not auto-advance at all with prefers-reduced-motion. Arrows, dots, touch swipe
 * and ←/→ keys; inactive slides are inert so keyboard focus stays on the visible one.
 *
 * @param {{ products: import("@/data/mappers").ProductCardData[] }} props
 */
export function HeroSlider({ products }) {
  const t = useT();
  const dir = useDirection();
  const count = products.length;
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
      <div {...swipeHandlers} className="grid touch-pan-y">
        {/* Every slide shares one grid cell, so the banner is as tall as its tallest slide (no layout shift). */}
        {products.map((product, position) => {
          const active = position === index;
          return (
            <div
              key={product.id}
              role="group"
              aria-roledescription="slide"
              aria-label={t("hero.slideOf", { index: position + 1, total: count })}
              aria-hidden={!active}
              inert={!active}
              className={cn(
                "relative isolate col-start-1 row-start-1 min-w-0 transition-opacity duration-700 ease-(--ease-luxe) motion-reduce:transition-none",
                active ? "z-10 opacity-100" : "z-0 opacity-0",
              )}
            >
              <ProductSlide product={product} first={position === 0} />
            </div>
          );
        })}
      </div>

      {count > 1 ? (
        <div className="container-page pointer-events-none absolute inset-x-0 bottom-4 z-20 flex items-center justify-between gap-2 md:bottom-6 md:justify-start lg:gap-8">
          <div className="pointer-events-auto flex items-center gap-1">
            {products.map((product, position) => (
              <button
                key={product.id}
                type="button"
                onClick={() => goTo(position)}
                aria-label={t("hero.goTo", { index: position + 1 })}
                aria-current={position === index ? "true" : undefined}
                className="group/dot grid h-11 w-6 place-items-center lg:w-8"
              >
                <span className={cn("h-0.5 transition-[width,background-color] duration-500", position === index ? "w-5 bg-gold lg:w-7" : "w-3.5 lg:w-4 bg-paper/50 group-hover/dot:bg-paper")} />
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
