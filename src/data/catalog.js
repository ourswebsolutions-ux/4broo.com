// Storefront catalogue read model — the ONLY module pages/APIs use to read products.
//
// Source: MySQL via src/services/*. Every function returns the shapes defined in
// ./mappers.js. An empty catalogue yields empty lists (pages show empty states) —
// no sample or placeholder products are ever served.
import "server-only";
import { cache } from "react";
import { getCollectionDefinition } from "@/content/collections";
import { DEFAULT_LOCALE } from "@/i18n/config";
import { getTranslator } from "@/i18n/server";
import { getExchangeRate } from "@/lib/currency/rates";
import { logger } from "@/lib/logger";
import { getCategoryBySlug, listCategoryTree, listShopCategories } from "@/services/categoryService";
import { parseCatalogQuery } from "@/lib/catalog/query";
import {
  countPublishedProducts,
  getFilterFacets,
  getPublishedProductBySlug,
  hasSalesData,
  listPublishedByIds,
  listPublishedProducts,
  paginatePublishedProducts,
} from "@/services/productService";
import { getPublicReviews } from "@/services/reviewService";
import { toProductCard, toProductDetail } from "./mappers";

export const PAGE_SIZE = 24;

/** USD display rate (decimal string) or null — resolved once per request. */
export const getUsdRate = cache(async () => (await getExchangeRate("PKR", "USD"))?.rate ?? null);

// ─── Helpers ─────────────────────────────────────────────────────────────────

async function cards(records) {
  const usdRate = await getUsdRate();
  return records.map((record) => toProductCard(record, { usdRate }));
}

/** Listing sections degrade to an empty state (logged) instead of taking the page down. */
async function resilient(label, task, fallback = []) {
  try {
    return await task();
  } catch (error) {
    logger.error(`Catalogue read failed: ${label}`, { error });
    return fallback;
  }
}

async function query({ filter, take, locale, sort }) {
  return cards(await listPublishedProducts({ filter, take, locale, sort }));
}

// ─── Public API ──────────────────────────────────────────────────────────────

export const getNewArrivals = ({ limit = 8, locale = DEFAULT_LOCALE } = {}) =>
  resilient("new arrivals", () => query({ filter: { flag: "newArrival" }, take: limit, locale }));

/** Flagged best sellers and products with real sales, ranked by units sold. Empty until something sells. */
export const getBestSellers = ({ limit = 4, locale = DEFAULT_LOCALE } = {}) =>
  resilient("best sellers", () => query({ filter: { popular: true }, sort: "bestSelling", take: limit, locale }));

export const getFeaturedProducts = ({ limit = 4, locale = DEFAULT_LOCALE } = {}) =>
  resilient("featured", () => query({ filter: { flag: "featured" }, take: limit, locale }));

/** "Trending" = real sales within this many days. */
export const TRENDING_DAYS = 30;
const trendingSince = () => new Date(Date.now() - TRENDING_DAYS * 24 * 60 * 60 * 1000);

/** Most sold in the last TRENDING_DAYS days (non-cancelled orders). Empty until something sells. */
export const getTrendingProducts = ({ limit = 12, locale = DEFAULT_LOCALE } = {}) =>
  resilient("trending", () => query({ filter: { soldSince: trendingSince() }, sort: "bestSelling", take: limit, locale }));

/** Most saved to wishlists. Empty until customers save products. */
export const getPopularProducts = ({ limit = 12, locale = DEFAULT_LOCALE } = {}) =>
  resilient("popular", () => query({ filter: { wishlisted: true }, sort: "popular", take: limit, locale }));

/** Products on sale, deepest discount first. */
export const getSpecialOffers = ({ limit = 12, locale = DEFAULT_LOCALE } = {}) =>
  resilient("special offers", () => query({ filter: { flag: "onSale" }, sort: "discount", take: limit, locale }));

/** Best rated by customers (approved reviews, 4★ and up). Empty until reviews are approved. */
export const getRecommendedProducts = ({ limit = 12, locale = DEFAULT_LOCALE } = {}) =>
  resilient("recommended", () => query({ filter: { minRating: 4 }, sort: "rating", take: limit, locale }));

/**
 * Homepage banner: products that can be bought right now (published, in stock, with a
 * photo). Leads with the newest arrival, then one product per remaining department —
 * featured first — so the banner follows the catalogue without any manual upkeep.
 */
export const getHeroProducts = ({ limit = 6, locale = DEFAULT_LOCALE } = {}) =>
  resilient("hero products", async () => {
    const departments = (await getShopCategories(locale)).filter((category) => !category.parent);
    const pick = (filter, sort) => query({ filter: { ...filter, inStock: true }, sort, take: 6, locale });
    const [newest, ...byDepartment] = await Promise.all([
      pick({}, "newest"),
      ...departments.map((department) => pick({ categories: [department.slug] }, "featured")),
    ]);
    const hasPhoto = (product) => product.images.length > 0;
    const lead = newest.find(hasPhoto);
    if (!lead) return [];
    const others = byDepartment.filter((products) => !products.some((product) => product.id === lead.id)).map((products) => products.find(hasPhoto));
    return [lead, ...others.filter(Boolean)].slice(0, limit);
  });

/** Cards for specific product ids (e.g. recently viewed), in the given order. */
export const getProductCardsByIds = (ids, { locale = DEFAULT_LOCALE } = {}) =>
  resilient("products by id", async () => cards(await listPublishedByIds(ids, { locale })));

/**
 * Every ACTIVE category that has published products (departments first, then their
 * subcategories), each with a count and an image: the category's own image, else the
 * primary image of one of its products. Read from the database — never a fixed list.
 */
export const getShopCategories = cache((locale = DEFAULT_LOCALE) => resilient("shop categories", () => listShopCategories({ locale })));

/** Departments with subcategories for the header / mobile navigation (empty when the DB is unavailable). */
export const getNavigationTree = cache((locale = DEFAULT_LOCALE) =>
  resilient("navigation", async () => (await listCategoryTree({ locale })).map(({ name, slug, children }) => ({ name, slug, children: children.map((child) => ({ name: child.name, slug: child.slug })) }))),
);

const EMPTY_FACETS = { sizes: [], colors: [], materials: [], price: { min: null, max: null }, genders: [], subcategories: [], flags: {}, inStock: 0, brands: [], ratings: [], discounts: [], departments: [] };

/** Listing core shared by collection and search pages: filter + sort + paginate + facets. */
async function runListing(label, { baseFilter, searchParams, locale, parentCategoryId }) {
  const usdRate = await getUsdRate();
  const { state, filter: userFilter, sort } = parseCatalogQuery(searchParams ?? {}, { usdRate });
  // The collection scope is kept apart from the user's filters so facets/user input can never widen it.
  const filter = { ...userFilter, base: baseFilter };

  const [listing, facets, salesData] = await Promise.all([
    resilient(label, () => paginatePublishedProducts({ filter, sort, page: state.page, pageSize: PAGE_SIZE, locale }), { items: [], total: 0, page: 1, pageCount: 1 }),
    resilient(`${label} facets`, () => getFilterFacets(filter, { parentCategoryId, locale }), EMPTY_FACETS),
    resilient("sales data", () => hasSalesData(), false),
  ]);
  return { state, products: await cards(listing.items), total: listing.total, page: listing.page, pageCount: listing.pageCount, facets, salesData, usdRate };
}

/** Turn request-time rules of a collection definition into concrete filters. */
function resolveCollectionFilter({ trending, ...filter }) {
  return trending ? { ...filter, soldSince: trendingSince() } : filter;
}

/**
 * A collection = editorial definition (src/content/collections.js) and/or a database
 * category with the same slug, filtered/sorted/paginated by the URL query.
 * Returns null when neither exists.
 */
export async function getCollection(slug, { locale = DEFAULT_LOCALE, searchParams } = {}) {
  const definition = getCollectionDefinition(slug);
  const category = await resilient(`category ${slug}`, () => getCategoryBySlug(slug, { locale }), null);
  if (!definition && !category) return null;

  // Editorial copy for defined collections is localised via the dictionaries (collectionCopy.<slug>).
  const t = definition ? await getTranslator(locale) : null;
  const copy = (field) => t(`collectionCopy.${slug}.${field}`);

  const collection = {
    slug,
    title: category?.name ?? copy("title"),
    eyebrow: definition ? copy("eyebrow") : (category?.parent?.name ?? ""),
    description: definition ? copy("description") : (category?.description ?? ""),
    image: category?.imageUrl ? { src: category.imageUrl, alt: category.name } : definition?.image ? { ...definition.image, alt: copy("title") } : null,
    filter: resolveCollectionFilter(definition?.filter ?? { categories: [slug] }),
    parent: category?.parent ? { name: category.parent.name, slug: category.parent.slug } : null,
  };

  // Subcategory facet is offered on department pages (top-level categories).
  const parentCategoryId = category && !category.parentId ? category.id : null;
  const listing = await runListing(`collection ${slug}`, { baseFilter: collection.filter, searchParams, locale, parentCategoryId });
  return { collection, ...listing };
}

/** Search results with the same filters / sorting / pagination as collections. */
export async function getSearchResults({ locale = DEFAULT_LOCALE, searchParams } = {}) {
  return runListing("search", { baseFilter: {}, searchParams, locale });
}

/** Full product page data (all images, variants, details) or null. */
export async function getProductDetail(slug, { locale = DEFAULT_LOCALE } = {}) {
  const usdRate = await getUsdRate();
  const record = await getPublishedProductBySlug(slug, { locale });
  return record ? toProductDetail(record, { usdRate }) : null;
}

/** Approved reviews for a product page (never includes reviewer emails). */
export const getProductReviews = (productId, { take = 20 } = {}) =>
  resilient("product reviews", async () => {
    const { items, total, breakdown } = await getPublicReviews(productId, { take });
    return {
      total,
      breakdown,
      items: items.map((review) => ({ ...review, createdAt: review.createdAt.toISOString() })),
    };
  }, { items: [], total: 0, breakdown: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 } });

/** Text search across published products. */
export async function searchProducts(text, { limit = 24, locale = DEFAULT_LOCALE } = {}) {
  const filter = { search: text };
  const [records, total] = await Promise.all([listPublishedProducts({ filter, take: limit, locale }), countPublishedProducts(filter)]);
  return { results: await cards(records), total };
}

/** Pieces from the same category (then the same department) for "You may also like". */
export async function getRelatedProducts(product, { limit = 4, locale = DEFAULT_LOCALE } = {}) {
  if (!product?.category) return [];
  return resilient("related products", async () => {
    const same = await listPublishedProducts({ filter: { categories: [product.category.slug] }, take: limit + 1, locale });
    let records = same.filter((record) => record.id !== product.id);
    const parent = product.category.parent?.slug;
    if (records.length < limit && parent) {
      const wider = await listPublishedProducts({ filter: { categories: [parent] }, take: limit + 1 + records.length, locale });
      const seen = new Set([product.id, ...records.map((record) => record.id)]);
      records = [...records, ...wider.filter((record) => !seen.has(record.id))];
    }
    return cards(records.slice(0, limit));
  });
}
