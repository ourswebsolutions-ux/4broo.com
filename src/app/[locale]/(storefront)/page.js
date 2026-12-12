import { CategoryShowcase } from "@/components/home/CategoryShowcase";
import { HeroSlider } from "@/components/home/HeroSlider";
import { ProductRail } from "@/components/product/ProductRail";
import { EmptyState } from "@/components/ui/EmptyState";
import { siteConfig } from "@/config/site";
import { getHomeContent } from "@/content/home";
import {
  getBestSellers,
  getFeaturedProducts,
  getNewArrivals,
  getPopularProducts,
  getRecommendedProducts,
  getShopCategories,
  getSpecialOffers,
  getTrendingProducts,
} from "@/data/catalog";
import { getTranslator } from "@/i18n/server";
import { getPublicContact } from "@/lib/settings";
import { createMetadata } from "@/utils/seo";

export async function generateMetadata({ params }) {
  const { locale } = await params;
  const t = await getTranslator(locale);
  return createMetadata({ path: "/", locale, description: `${siteConfig.name} — ${t("brand.tagline")}. ${t("home.hero.subtitle")}` });
}

// Catalogue data is re-read at most once a minute (ISR) — fast pages, fresh stock.
export const revalidate = 60;

function OrganizationJsonLd({ social }) {
  const data = [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: siteConfig.name,
      url: siteConfig.url,
      logo: `${siteConfig.url}/brand/logo-full.png`,
      slogan: siteConfig.tagline,
      description: siteConfig.description,
      ...(social.length && { sameAs: social.map((item) => item.href) }),
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: siteConfig.name,
      url: siteConfig.url,
      potentialAction: {
        "@type": "SearchAction",
        target: `${siteConfig.url}/search?q={search_term_string}`,
        "query-input": "required name=search_term_string",
      },
    },
  ];
  // JSON.stringify output is escaped for "<" to keep the script tag safe.
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}

/**
 * Shopping-first homepage: promotional slider → every category from the database →
 * product rails (featured, best sellers, popular, new, trending, offers, top rated).
 * Every rail is real catalogue data and is hidden while empty — no placeholder products.
 */
export default async function HomePage({ params }) {
  const { locale } = await params;
  const RAIL_LIMIT = 12;
  const [t, categories, featured, bestSellers, popular, newArrivals, trending, specialOffers, recommended, contact] = await Promise.all([
    getTranslator(locale),
    getShopCategories(locale),
    getFeaturedProducts({ limit: RAIL_LIMIT, locale }),
    getBestSellers({ limit: RAIL_LIMIT, locale }),
    getPopularProducts({ limit: RAIL_LIMIT, locale }),
    getNewArrivals({ limit: RAIL_LIMIT, locale }),
    getTrendingProducts({ limit: RAIL_LIMIT, locale }),
    getSpecialOffers({ limit: RAIL_LIMIT, locale }),
    getRecommendedProducts({ limit: RAIL_LIMIT, locale }),
    getPublicContact(),
  ]);
  const products = { featured, bestSellers, popular, newArrivals, trending, specialOffers, recommended };

  const categorySlugs = new Set(categories.map((category) => category.slug));
  const isAvailable = (requirement) =>
    requirement.startsWith("category:") ? categorySlugs.has(requirement.slice("category:".length)) : (products[requirement]?.length ?? 0) > 0;
  const content = getHomeContent(t, isAvailable);
  const rails = content.rails.filter((rail) => products[rail.key].length);

  return (
    <>
      <OrganizationJsonLd social={contact.social} />
      {/* The first hero slide carries the page's h1; keep one for search engines when no slide is shown. */}
      {content.slides.length ? null : <h1 className="sr-only">{`${siteConfig.name} — ${t("brand.tagline")}`}</h1>}
      <HeroSlider slides={content.slides} />
      <CategoryShowcase id="home-categories" title={content.categories.title} categories={categories} countLabel={(count) => t(count === 1 ? "collection.piece" : "collection.pieces", { count })} />
      <div className="container-page flex flex-col gap-14 py-12 sm:gap-20 sm:py-16">
        {rails.length ? (
          rails.map((rail, index) => (
            <ProductRail key={rail.key} id={`rail-${rail.key}`} title={rail.title} eyebrow={rail.eyebrow} viewAll={rail.viewAll} products={products[rail.key]} preloadFirst={index === 0 && !content.slides.length ? 4 : 0} />
          ))
        ) : (
          <EmptyState title={content.empty.title} description={content.empty.description} />
        )}
      </div>
    </>
  );
}
