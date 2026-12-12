// Homepage structure. Imagery: licensed editorial photography (docs/MEDIA_CREDITS.md);
// all wording comes from the dictionaries (`home.*`), so every language is complete.
// Products and categories are NEVER listed here — they come from the database.

const img = (name) => `/images/storefront/${name}`;

/**
 * Hero slides. Each slide promotes a collection and is shown only when that collection
 * currently has products (`requires`, checked by the page) — never a banner to an empty page.
 * Desktop crops are landscape, mobile crops portrait.
 */
const SLIDES = [
  {
    id: "new-season",
    href: "/collections/new-arrivals",
    requires: "newArrivals",
    desktop: { src: img("hero-desktop.jpg"), width: 2400, height: 1600 },
    mobile: { src: img("hero-mobile.jpg"), width: 1000, height: 1500 },
    alt: (t) => t("home.hero.alt"),
    position: "50% 40%",
  },
  {
    id: "men",
    href: "/collections/men",
    requires: "category:men",
    desktop: { src: img("lookbook-3.jpg"), width: 1400, height: 860 },
    mobile: { src: img("collection-men-main.jpg"), width: 1067, height: 1600 },
    alt: (t) => t("home.lookbook.alts")[1],
    position: "60% 35%",
  },
  {
    id: "women",
    href: "/collections/women",
    requires: "category:women",
    desktop: { src: img("lookbook-6.jpg"), width: 1400, height: 933 },
    mobile: { src: img("collection-women-main.jpg"), width: 1280, height: 1600 },
    alt: (t) => t("home.lookbook.alts")[5],
    position: "55% 35%",
  },
  {
    id: "kids",
    href: "/collections/kids",
    requires: "category:kids",
    desktop: { src: img("category-kids.jpg"), width: 1400, height: 933 },
    mobile: { src: img("collection-kids-main.jpg"), width: 1067, height: 1600 },
    alt: (t) => t("home.departments.alts.kids"),
    position: "50% 30%",
  },
  {
    id: "accessories",
    href: "/collections/accessories",
    requires: "category:accessories",
    desktop: { src: img("accessories-watches.jpg"), width: 1400, height: 1050 },
    mobile: { src: img("category-accessories.jpg"), width: 801, height: 1200 },
    alt: (t) => t("home.departments.alts.accessories"),
    position: "50% 50%",
  },
  {
    id: "offers",
    href: "/collections/sale",
    requires: "specialOffers",
    desktop: { src: img("promo.jpg"), width: 2000, height: 1500 },
    mobile: { src: img("lookbook-4.jpg"), width: 800, height: 1200 },
    alt: (t) => t("home.promo.alt"),
    position: "50% 35%",
  },
];

/**
 * Product rails in display order. `view` is the "View all" destination (a collection
 * with the same rule, sorted the same way). Empty rails are not rendered.
 */
export const HOME_RAILS = [
  { key: "featured", view: "/collections/featured" },
  { key: "bestSellers", view: "/collections/best-sellers?sort=best-selling" },
  { key: "popular", view: "/collections/popular?sort=popular" },
  { key: "newArrivals", view: "/collections/new-arrivals?sort=newest" },
  { key: "trending", view: "/collections/trending?sort=best-selling" },
  { key: "specialOffers", view: "/collections/sale" },
  { key: "recommended", view: "/collections/top-rated?sort=top-rated" },
];

/**
 * @param {(key: string, vars?: object) => any} t  server translator for the page's locale
 * @param {(requirement: string) => boolean} isAvailable  whether a slide's collection has products
 */
export function getHomeContent(t, isAvailable = () => true) {
  return {
    slides: SLIDES.filter((slide) => isAvailable(slide.requires)).map((slide) => ({
      id: slide.id,
      eyebrow: t(`home.slides.${slide.id}.eyebrow`),
      title: t(`home.slides.${slide.id}.title`),
      text: t(`home.slides.${slide.id}.text`),
      cta: { label: t(`home.slides.${slide.id}.cta`), href: slide.href },
      image: { desktop: slide.desktop, mobile: slide.mobile, alt: slide.alt(t), position: slide.position },
    })),
    categories: { title: t("home.categories.title") },
    rails: HOME_RAILS.map((rail) => ({
      ...rail,
      title: t(`home.rails.${rail.key}.title`),
      eyebrow: t(`home.rails.${rail.key}.eyebrow`),
      viewAll: { label: t("home.showcase.viewAll"), href: rail.view },
    })),
    empty: { title: t("home.showcase.emptyTitle"), description: t("home.showcase.emptyText") },
  };
}
