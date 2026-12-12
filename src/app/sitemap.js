import { siteConfig } from "@/config/site";
import { collections } from "@/content/collections";
import { INFO_PAGE_SLUGS } from "@/content/pages";
import { logger } from "@/lib/logger";
import { listCategoryTree } from "@/services/categoryService";
import { listPublishedSlugs } from "@/services/productService";

// Rebuilt at most hourly: new products and categories appear without a deploy.
export const revalidate = 3600;

const absolute = (path) => `${siteConfig.url}${path === "/" ? "" : path}` || siteConfig.url;

const entry = (path, options) => ({ url: absolute(path), ...options });

async function safe(label, task) {
  try {
    return await task();
  } catch (error) {
    logger.error(`Sitemap: ${label} unavailable`, { error });
    return [];
  }
}

export default async function sitemap() {
  const now = new Date();
  const [products, tree] = await Promise.all([safe("products", () => listPublishedSlugs()), safe("categories", () => listCategoryTree())]);

  const collectionSlugs = new Set(collections.map((collection) => collection.slug));
  for (const department of tree) {
    collectionSlugs.add(department.slug);
    for (const child of department.children ?? []) collectionSlugs.add(child.slug);
  }

  return [
    entry("/", { lastModified: now, changeFrequency: "daily", priority: 1 }),
    ...[...collectionSlugs].map((slug) => entry(`/collections/${slug}`, { lastModified: now, changeFrequency: "daily", priority: 0.8 })),
    ...products.map((product) => entry(`/products/${product.slug}`, { lastModified: product.updatedAt, changeFrequency: "weekly", priority: 0.7 })),
    ...INFO_PAGE_SLUGS.map((slug) => entry(`/${slug}`, { lastModified: now, changeFrequency: "monthly", priority: 0.4 })),
    entry("/track-order", { lastModified: now, changeFrequency: "yearly", priority: 0.3 }),
    entry("/feedback", { lastModified: now, changeFrequency: "yearly", priority: 0.3 }),
  ];
}
