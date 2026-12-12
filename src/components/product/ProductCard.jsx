"use client";

import { ImagePlaceholder, SmartImage } from "@/components/media/SmartImage";
import { useShop } from "@/components/shop/ShopProvider";
import { Icon } from "@/components/ui/Icon";
import { Spinner } from "@/components/ui/Spinner";
import { useT } from "@/i18n/I18nProvider";
import Link from "@/i18n/Link";
import { cn } from "@/utils/cn";
import { FavoriteButton } from "./FavoriteButton";
import { getProductBadges, ProductBadge } from "./ProductBadge";
import { ProductPrice } from "./ProductPrice";
import { useQuickView } from "./QuickView";
import { StarRating } from "./StarRating";

export const PRODUCT_CARD_SIZES = "(min-width: 1280px) 22vw, (min-width: 768px) 30vw, 46vw";

// A 44px touch target with a 36px light disc behind the icon, legible on any photo.
const ICON_BUTTON = "relative isolate before:absolute before:inset-1 before:-z-10 before:rounded-full before:bg-paper/85 before:transition-colors hover:before:bg-paper";

/**
 * Product tile, rendered from the `ProductCardData` shape (src/data/mappers.js).
 * Shows brand/category, name, real rating, price + discount, availability, wishlist,
 * Quick View and Add to bag. "Add to bag" is one tap when there is nothing to choose
 * (a single variant without size/colour); otherwise it opens Quick View to pick options.
 *
 * @param {{ product: import("@/data/mappers").ProductCardData, preload?: boolean, className?: string }} props
 */
export function ProductCard({ product, preload = false, className }) {
  const t = useT();
  const shop = useShop();
  const quickView = useQuickView();
  const [primary, secondary] = product.images;
  const badges = getProductBadges(product, t);
  const soldOut = product.stock.status === "out_of_stock";
  const quickAdd = product.quickAddVariantId;
  const adding = quickAdd ? shop.isPending(`add:${quickAdd}`) : false;

  const addToBag = () => {
    if (soldOut) return;
    if (quickAdd) shop.addToCart(quickAdd, 1);
    else quickView?.open(product.slug);
  };

  return (
    <article className={cn("group relative flex h-full flex-col", className)}>
      {/* Fixed 4:5 frame → consistent grid, zero layout shift. */}
      <div className="relative aspect-[4/5] overflow-hidden bg-bone transition-shadow duration-500 group-hover:shadow-[0_24px_48px_-28px_rgb(11_11_10/0.45)]">
        <Link href={product.href} className="absolute inset-0" tabIndex={-1} aria-hidden="true">
          {primary ? (
            <SmartImage
              src={primary.src}
              alt={primary.alt}
              fill
              sizes={PRODUCT_CARD_SIZES}
              preload={preload}
              className={cn(
                "object-cover transition-[opacity,scale] duration-[900ms] ease-(--ease-luxe) group-hover:scale-[1.04]",
                secondary && "group-hover:opacity-0",
                soldOut && "opacity-80",
              )}
            />
          ) : (
            <ImagePlaceholder className="absolute inset-0" />
          )}
          {secondary ? (
            <SmartImage
              src={secondary.src}
              alt=""
              fill
              sizes={PRODUCT_CARD_SIZES}
              className="object-cover opacity-0 transition-opacity duration-700 ease-(--ease-luxe) group-hover:opacity-100"
            />
          ) : null}
        </Link>

        {badges.length ? (
          <div className="pointer-events-none absolute start-2 top-2 flex flex-col items-start gap-1.5 sm:start-3 sm:top-3">
            {/* Phones show only the most important badge, so the photo stays visible. */}
            {badges.map((badge, index) => (
              <ProductBadge key={badge.variant} variant={badge.variant} className={cn("max-sm:px-2 max-sm:py-1 max-sm:!text-[0.5625rem] max-sm:!tracking-[0.12em]", index > 0 && "max-sm:hidden")}>
                {badge.label}
              </ProductBadge>
            ))}
          </div>
        ) : null}

        <div className="absolute end-1 top-1 flex flex-col sm:end-1.5 sm:top-1.5">
          <FavoriteButton productId={product.id} productName={product.name} className={ICON_BUTTON} />
          {quickView ? (
            <button
              type="button"
              onClick={() => quickView.open(product.slug)}
              aria-label={t("product.quickViewOf", { name: product.name })}
              className={cn("hidden size-11 place-items-center text-ink transition-[colors,opacity] duration-300 hover:text-gold-deep sm:grid lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100", ICON_BUTTON)}
            >
              <Icon name="eye" className="size-5" />
            </button>
          ) : null}
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-1 pt-3 sm:gap-1.5 sm:pt-3.5">
        {product.brand || product.category ? <p className="eyebrow truncate !text-[0.625rem] text-mute max-sm:!tracking-[0.16em]">{product.brand ?? product.category.name}</p> : null}
        {/* Two lines are always reserved, so prices and buttons line up across a row. */}
        <h3 className="min-h-[2.75em] text-sm leading-snug sm:min-h-[calc(2.75em+0.25rem)] sm:text-[0.9375rem]">
          <Link href={product.href} className="line-clamp-2 underline-offset-4 sm:py-0.5 hover:underline">
            {product.name}
          </Link>
        </h3>
        {product.rating.count ? (
          <StarRating value={product.rating.average} count={product.rating.count} label={t("reviews.ratingLabel", { rating: product.rating.average, count: product.rating.count })} />
        ) : null}
        <ProductPrice price={product.price} />
        <p className={cn("text-xs", soldOut ? "text-danger" : product.stock.status === "low_stock" ? "text-gold-deep" : "text-success")}>
          {soldOut ? t("product.badge.soldOut") : product.stock.status === "low_stock" ? t("product.lowStock") : t("product.inStock")}
        </p>

        <div className="mt-auto pt-2.5">
        <button
          type="button"
          onClick={addToBag}
          disabled={soldOut || adding}
          aria-busy={adding || undefined}
          className="eyebrow inline-flex h-11 w-full items-center justify-center gap-2 whitespace-nowrap border border-ink !text-[0.6875rem] transition-colors max-sm:!tracking-[0.1em] duration-300 hover:bg-ink hover:text-paper disabled:cursor-not-allowed disabled:border-line disabled:text-mute disabled:hover:bg-transparent"
        >
          {adding ? <Spinner /> : <Icon name="bag" className="hidden size-4 sm:block" />}
          {soldOut ? t("product.badge.soldOut") : quickAdd ? t("product.addToBag") : t("product.chooseOptions")}
          <span className="sr-only">: {product.name}</span>
        </button>
        </div>
      </div>
    </article>
  );
}
