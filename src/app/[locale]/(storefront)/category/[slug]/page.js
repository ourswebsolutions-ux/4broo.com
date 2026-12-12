import { permanentRedirect } from "next/navigation";
import { localizeHref } from "@/i18n/navigation";

/**
 * /category/<slug> is an alias: category pages live at /collections/<slug> (the canonical
 * URL used in navigation, the sitemap and structured data). Query strings are kept.
 */
export default async function CategoryAlias({ params, searchParams }) {
  const [{ slug, locale }, query] = await Promise.all([params, searchParams]);
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) for (const item of [].concat(value)) search.append(key, item);
  const suffix = search.toString();
  permanentRedirect(`${localizeHref(`/collections/${encodeURIComponent(slug)}`, locale)}${suffix ? `?${suffix}` : ""}`);
}
