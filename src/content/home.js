// Homepage structure. All wording comes from the dictionaries (`home.*`), so every
// language is complete. Products, categories and the hero banner are NEVER listed
// here — they come from the database.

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

/** @param {(key: string, vars?: object) => any} t  server translator for the page's locale */
export function getHomeContent(t) {
  return {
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
