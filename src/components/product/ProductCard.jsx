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
          <div className="pointer-events-none absolute start-3 top-3 flex flex-col items-start gap-1.5">
            {badges.map((badge) => (
              <ProductBadge key={badge.variant} variant={badge.variant}>
                {badge.label}
              </ProductBadge>
            ))}
          </div>
        ) : null}

        <div className="absolute end-1.5 top-1.5 flex flex-col">
          <FavoriteButton productId={product.id} productName={product.name} className="hover:bg-paper/60" />
          {quickView ? (
            <button
              type="button"
              onClick={() => quickView.open(product.slug)}
              aria-label={t("product.quickViewOf", { name: product.name })}
              className="grid size-11 place-items-center text-ink transition-[colors,opacity] duration-300 hover:bg-paper/60 hover:text-gold-deep lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100"
            >
              <Icon name="eye" className="size-5" />
            </button>
          ) : null}
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-1.5 pt-3.5">
        {product.brand || product.category ? <p className="eyebrow !text-[0.625rem] text-mute">{product.brand ?? product.category.name}</p> : null}
        <h3 className="text-[0.9375rem] leading-snug">
          <Link href={product.href} className="line-clamp-2 py-0.5 underline-offset-4 hover:underline">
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
          className="eyebrow inline-flex h-11 w-full items-center justify-center gap-2 border border-ink !text-[0.6875rem] transition-colors duration-300 hover:bg-ink hover:text-paper disabled:cursor-not-allowed disabled:border-line disabled:text-mute disabled:hover:bg-transparent"
        >
          {adding ? <Spinner /> : <Icon name="bag" className="size-4" />}
          {soldOut ? t("product.badge.soldOut") : quickAdd ? t("product.addToBag") : t("product.chooseOptions")}
          <span className="sr-only">: {product.name}</span>
        </button>
        </div>
      </div>
    </article>
  );
}
