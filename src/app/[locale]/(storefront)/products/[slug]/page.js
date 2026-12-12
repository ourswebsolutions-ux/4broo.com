import { notFound } from "next/navigation";
import { cache } from "react";
import { getProductBadges, ProductBadge } from "@/components/product/ProductBadge";
import { FavoriteButton } from "@/components/product/FavoriteButton";
import { ProductGallery } from "@/components/product/ProductGallery";
import { ProductPurchasePanel } from "@/components/product/ProductPurchasePanel";
import { ProductRail } from "@/components/product/ProductRail";
import { RecentlyViewed } from "@/components/product/RecentlyViewed";
import { StarRating } from "@/components/product/StarRating";
import { ReviewsSection } from "@/components/reviews/ReviewsSection";
import { Icon } from "@/components/ui/Icon";
import { siteConfig } from "@/config/site";
import { getProductDetail, getProductReviews, getRelatedProducts } from "@/data/catalog";
import Link from "@/i18n/Link";
import { localizeHref } from "@/i18n/navigation";
import { getTranslator } from "@/i18n/server";
import { getPublicContact } from "@/lib/settings";
import { createMetadata } from "@/utils/seo";

// Rendered on first request, then cached and revalidated every minute (ISR).
export const dynamicParams = true;
export const revalidate = 60;

const loadProduct = cache((slug, locale) => getProductDetail(slug, { locale }));

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }) {
  const { slug, locale } = await params;
  const product = await loadProduct(slug, locale);
  if (!product) return {};
  const image = product.images[0];
  return createMetadata({
    title: product.seo.title ?? product.name,
    description: product.seo.description ?? product.shortDescription ?? undefined,
    keywords: product.seo.keywords ?? undefined,
    path: product.href,
    locale,
    type: "website",
    images: image ? [{ url: image.src, width: image.width, height: image.height, alt: image.alt }] : undefined,
  });
}

/** schema.org Product with a PKR offer (+ rating from approved reviews) — only for real catalogue data. */
function ProductJsonLd({ product, locale }) {
  const prices = product.variants.length ? product.variants.map((variant) => Number(variant.price.amount)) : [Number(product.price.amount)];
  const inStock = product.stock.status !== "out_of_stock";
  const data = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.seo.description ?? product.shortDescription ?? product.description ?? undefined,
    image: product.images.map((image) => image.src),
    sku: product.sku ?? product.variants[0]?.sku,
    brand: { "@type": "Brand", name: product.brand ?? siteConfig.name },
    ...(product.material && { material: product.material }),
    ...(product.rating.count && {
      aggregateRating: { "@type": "AggregateRating", ratingValue: product.rating.average.toFixed(1), reviewCount: product.rating.count, bestRating: 5, worstRating: 1 },
    }),
    ...(product.category && { category: product.category.name }),
    offers: {
      "@type": "AggregateOffer",
      priceCurrency: product.price.currency,
      lowPrice: Math.min(...prices).toFixed(2),
      highPrice: Math.max(...prices).toFixed(2),
      offerCount: Math.max(1, product.variants.length),
      availability: inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      url: `${siteConfig.url}${localizeHref(product.href, locale)}`,
    },
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

export default async function ProductPage({ params }) {
  const { slug, locale } = await params;
  const [product, t] = await Promise.all([loadProduct(slug, locale), getTranslator(locale)]);
  if (!product) notFound();
  const [related, reviews] = await Promise.all([getRelatedProducts(product, { limit: 12, locale }), getProductReviews(product.id)]);
  const specifications = [
    product.brand && { label: t("product.brand"), value: product.brand },
    product.material && { label: t("product.material"), value: product.material },
    product.category && { label: t("product.category"), value: [product.category.parent?.name, product.category.name].filter(Boolean).join(" / ") },
    ...product.specifications,
  ].filter(Boolean);

  const { whatsappNumber } = await getPublicContact();
  const badges = getProductBadges(product, t);
  const crumbs = [
    product.category?.parent && { label: product.category.parent.name, href: `/collections/${product.category.parent.slug}` },
    product.category && { label: product.category.name, href: `/collections/${product.category.slug}` },
  ].filter(Boolean);

  return (
    <>
      <ProductJsonLd product={product} locale={locale} />

      <div className="container-page pt-6 sm:pt-8">
        <nav aria-label={t("breadcrumb.label")}>
          <ol className="flex flex-wrap items-center gap-2 text-xs text-mute">
            <li>
              <Link href="/" className="inline-block py-2 hover:underline">
                {t("breadcrumb.home")}
              </Link>
            </li>
            {crumbs.map((crumb) => (
              <li key={crumb.href} className="flex items-center gap-2">
                <span aria-hidden="true">/</span>
                <Link href={crumb.href} className="inline-block py-2 hover:underline">
                  {crumb.label}
                </Link>
              </li>
            ))}
          </ol>
        </nav>
      </div>

      <div className="container-page grid gap-10 pb-16 pt-4 sm:pb-24 lg:grid-cols-12 lg:gap-14">
        <div className="lg:col-span-7">
          <ProductGallery images={product.images} productName={product.name} />
        </div>

        <div className="lg:col-span-5">
          <div className="flex flex-col gap-8 lg:sticky lg:top-36">
            <header className="flex flex-col gap-4">
              {badges.length ? (
                <div className="flex flex-wrap gap-1.5">
                  {badges.map((badge) => (
                    <ProductBadge key={badge.variant} variant={badge.variant} className={badge.variant === "new" ? "border border-line" : ""}>
                      {badge.label}
                    </ProductBadge>
                  ))}
                </div>
              ) : null}
              {product.brand || product.category ? <p className="eyebrow text-gold-deep">{product.brand ?? product.category.name}</p> : null}
              <div className="flex items-start justify-between gap-4">
                <h1 className="headline text-display-sm">{product.name}</h1>
                <FavoriteButton productId={product.id} productName={product.name} className="-me-2 shrink-0" />
              </div>
              {product.rating.count ? (
                <a href="#reviews" className="inline-flex items-center gap-2 self-start py-1 text-sm underline-offset-4 hover:underline">
                  <StarRating value={product.rating.average} count={product.rating.count} showValue label={t("reviews.ratingLabel", { rating: product.rating.average.toFixed(1), count: product.rating.count })} />
                </a>
              ) : null}
              {product.shortDescription ? <p dir="auto" className="text-[0.9375rem] leading-relaxed text-subtle">{product.shortDescription}</p> : null}
              {product.highlights.length ? (
                <ul className="flex flex-col gap-2 text-sm text-ink">
                  {product.highlights.map((item) => (
                    <li key={item} dir="auto" className="flex gap-2.5">
                      <Icon name="check" className="mt-0.5 size-4 shrink-0 text-gold-deep" strokeWidth={2} />
                      {item}
                    </li>
                  ))}
                </ul>
              ) : null}
            </header>

            <ProductPurchasePanel product={product} whatsappNumber={whatsappNumber} />

            <div className="flex flex-col border-t border-line">
              {product.description || product.features.length ? (
                <details open className="group/acc border-b border-line">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
                    <h2 className="eyebrow">{t("product.details")}</h2>
                    <Icon name="chevronDown" className="size-4 text-mute transition-transform duration-300 group-open/acc:rotate-180" />
                  </summary>
                  <div className="flex flex-col gap-5 pb-6">
                    {product.description ? <div dir="auto" className="whitespace-pre-line text-[0.9375rem] leading-relaxed text-subtle">{product.description}</div> : null}
                    {product.features.length ? (
                      <div className="flex flex-col gap-2.5">
                        <h3 className="text-sm font-medium">{t("product.features")}</h3>
                        <ul className="flex list-disc flex-col gap-1.5 ps-5 text-sm leading-relaxed text-subtle marker:text-gold-deep">
                          {product.features.map((feature) => (
                            <li key={feature} dir="auto">
                              {feature}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </div>
                </details>
              ) : null}

              {specifications.length ? (
                <details open={!product.description} className="group/acc border-b border-line">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
                    <h2 className="eyebrow">{t("product.specifications")}</h2>
                    <Icon name="chevronDown" className="size-4 text-mute transition-transform duration-300 group-open/acc:rotate-180" />
                  </summary>
                  <dl className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-x-6 pb-6 text-sm">
                    {specifications.map((row) => (
                      <div key={`${row.label}:${row.value}`} className="col-span-2 grid grid-cols-subgrid border-b border-line/70 py-2.5 last:border-0">
                        <dt className="text-mute" dir="auto">
                          {row.label}
                        </dt>
                        <dd dir="auto">{row.value}</dd>
                      </div>
                    ))}
                  </dl>
                </details>
              ) : null}

              <details className="group/acc border-b border-line">
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
                  <h2 className="eyebrow">{t("product.shippingReturns")}</h2>
                  <Icon name="chevronDown" className="size-4 text-mute transition-transform duration-300 group-open/acc:rotate-180" />
                </summary>
                <div className="flex flex-col gap-3 pb-6 text-sm leading-relaxed text-subtle">
                  <p>{t("product.shippingSummary")}</p>
                  <p>{t("product.returnsSummary")}</p>
                  <p className="flex flex-wrap gap-x-5 gap-y-1">
                    <Link href="/shipping" className="text-ink underline underline-offset-4">
                      {t("product.shippingPolicy")}
                    </Link>
                    <Link href="/returns" className="text-ink underline underline-offset-4">
                      {t("product.returnPolicy")}
                    </Link>
                  </p>
                </div>
              </details>
            </div>
          </div>
        </div>
      </div>

      <ReviewsSection product={product} reviews={reviews} t={t} />

      {related.length ? (
        <div className="border-t border-line">
          <div className="container-page section-y-sm">
            <ProductRail
              id="related-title"
              eyebrow={t("product.related")}
              title={product.category?.parent?.name ?? product.category?.name ?? t("product.related")}
              viewAll={product.category ? { label: t("product.relatedMore", { category: product.category.name }), href: `/collections/${product.category.slug}` } : undefined}
              products={related}
            />
          </div>
        </div>
      ) : null}

      <RecentlyViewed productId={product.id} />
    </>
  );
}
