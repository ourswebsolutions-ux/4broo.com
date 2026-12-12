"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { useDirection, useT } from "@/i18n/I18nProvider";
import Link from "@/i18n/Link";
import { cn } from "@/utils/cn";
import { ProductCard } from "./ProductCard";

/**
 * Horizontally scrolling product row (native scroll + snap: touch swipe, trackpad and
 * keyboard work natively). Arrow buttons page by one visible width and disable at the
 * ends; RTL scrolls the other way.
 *
 * @param {{ id: string, title: string, eyebrow?: string, viewAll?: { label: string, href: string }, products: import("@/data/mappers").ProductCardData[], preloadFirst?: number }} props
 */
export function ProductRail({ id, title, eyebrow, viewAll, products, preloadFirst = 0 }) {
  const label = title;
  const t = useT();
  const dir = useDirection();
  const trackRef = useRef(null);
  const [edges, setEdges] = useState({ start: true, end: products.length <= 2 });

  const measure = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    // scrollLeft is ≤ 0 in RTL; its magnitude is the distance from the start edge.
    const offset = Math.abs(track.scrollLeft);
    const max = track.scrollWidth - track.clientWidth;
    setEdges({ start: offset <= 4, end: offset >= max - 4 });
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(track);
    return () => observer.disconnect();
  }, [measure, products.length]);

  const page = (direction) => {
    const track = trackRef.current;
    if (!track) return;
    const amount = track.clientWidth * 0.9 * direction * (dir === "rtl" ? -1 : 1);
    track.scrollBy({ left: amount, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  const arrow = "grid size-11 place-items-center border border-line bg-paper text-ink transition-colors hover:border-ink disabled:cursor-default disabled:opacity-35 disabled:hover:border-line";

  return (
    <section aria-labelledby={id} className="flex flex-col gap-6 sm:gap-8">
      <div className="flex items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-2">
          {eyebrow ? <p className="eyebrow text-gold-deep">{eyebrow}</p> : null}
          <h2 id={id} className="headline text-[1.375rem] leading-tight sm:text-[2rem]">
            {title}
          </h2>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {viewAll ? (
            <Link href={viewAll.href} className="eyebrow inline-flex min-h-11 whitespace-nowrap max-sm:!tracking-[0.14em] md:me-1 items-center gap-2 text-ink underline decoration-line underline-offset-[6px] hover:decoration-ink">
              {viewAll.label}
              <span className="sr-only">: {title}</span>
            </Link>
          ) : null}
          <div className="hidden gap-2 md:flex">
            <button type="button" onClick={() => page(-1)} disabled={edges.start} aria-label={t("rail.previous", { label })} className={arrow}>
              <Icon name="chevronRight" className="size-4 -scale-x-100 rtl:scale-x-100" />
            </button>
            <button type="button" onClick={() => page(1)} disabled={edges.end} aria-label={t("rail.next", { label })} className={arrow}>
              <Icon name="chevronRight" className="size-4 rtl:-scale-x-100" />
            </button>
          </div>
        </div>
      </div>

      <ul
        ref={trackRef}
        onScroll={measure}
        aria-label={label}
        className="scrollbar-none -mx-[clamp(1rem,4vw,3.5rem)] flex snap-x snap-mandatory scroll-px-[clamp(1rem,4vw,3.5rem)] gap-3 overflow-x-auto overscroll-x-contain px-[clamp(1rem,4vw,3.5rem)] pb-2 sm:gap-5"
      >
        {products.map((product, index) => (
          <li key={product.id} className={cn("w-[45%] shrink-0 snap-start sm:w-[30%] lg:w-[23%] xl:w-[18.5%]")}>
            <ProductCard product={product} preload={index < preloadFirst} />
          </li>
        ))}
      </ul>
    </section>
  );
}
