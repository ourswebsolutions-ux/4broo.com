import { notFound } from "next/navigation";
import { cache } from "react";
import { SmartImage } from "@/components/media/SmartImage";
import { Button } from "@/components/ui/Button";
import { getCollection } from "@/data/catalog";
import Link from "@/i18n/Link";
import { getTranslator } from "@/i18n/server";
import { createMetadata } from "@/utils/seo";
import { CatalogResults } from "./CatalogResults";

export const loadCollection = cache((slug, locale, query) => getCollection(slug, { locale, searchParams: new URLSearchParams(query) }));

export async function collectionMetadata({ slug, locale, query }) {
  const result = await loadCollection(slug, locale, query);
  if (!result) return {};
  const { collection, state } = result;
  const filtered = query.length > 0;
  return createMetadata({
    title: state.page > 1 ? `${collection.title} — ${state.page}` : collection.title,
    description: collection.description || undefined,
    path: `/collections/${slug}`,
    locale,
    // Canonical stays on the unfiltered page; filtered permutations are not indexed.
    noIndex: filtered,
  });
}

/** Compact category header (breadcrumb, image, count, subcategories) + database-driven filterable listing. */
export async function CollectionView({ slug, locale, query }) {
  const [result, t] = await Promise.all([loadCollection(slug, locale, query), getTranslator(locale)]);
  if (!result) notFound();

  const { collection, state, facets, products, total, page, pageCount, salesData, usdRate } = result;
  const subNav = facets.subcategories.filter((sub) => sub.count > 0);

  return (
    <>
      <section className="border-b border-line bg-bone/60">
        <div className="container-page flex flex-col gap-5 pb-7 pt-5 sm:pb-9 sm:pt-6">
          <nav aria-label={t("breadcrumb.label")}>
            <ol className="flex flex-wrap items-center gap-2 text-xs text-mute">
              <li>
                <Link href="/" className="inline-block py-2 hover:underline">
                  {t("breadcrumb.home")}
                </Link>
              </li>
              {collection.parent ? (
                <li className="flex items-center gap-2">
                  <span aria-hidden="true">/</span>
                  <Link href={`/collections/${collection.parent.slug}`} className="inline-block py-2 hover:underline">
                    {collection.parent.name}
                  </Link>
                </li>
              ) : null}
              <li className="flex items-center gap-2">
                <span aria-hidden="true">/</span>
                <span aria-current="page" className="text-ink">
                  {collection.title}
                </span>
              </li>
            </ol>
          </nav>

          <div className="flex items-center gap-5 sm:gap-7">
            {collection.image ? (
              <div className="relative hidden aspect-square w-24 shrink-0 overflow-hidden bg-sand sm:block lg:w-28">
                <SmartImage src={collection.image.src} alt="" fill preload sizes="112px" className="object-cover" />
              </div>
            ) : null}
            <div className="flex min-w-0 flex-col gap-2">
              {collection.eyebrow ? <p className="eyebrow text-gold-deep">{collection.eyebrow}</p> : null}
              <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                <h1 className="headline text-[2rem] leading-tight sm:text-[2.5rem]">{collection.title}</h1>
                <p className="text-sm tabular-nums text-mute">{t(total === 1 ? "collection.piece" : "collection.pieces", { count: total })}</p>
              </div>
              {collection.description ? <p className="max-w-2xl text-sm leading-relaxed text-subtle">{collection.description}</p> : null}
            </div>
          </div>

          {subNav.length ? (
            <ul className="scrollbar-none -mx-[clamp(1rem,4vw,3.5rem)] flex gap-2 overflow-x-auto px-[clamp(1rem,4vw,3.5rem)]">
              {subNav.map((sub) => (
                <li key={sub.slug} className="shrink-0">
                  <Link href={`/collections/${sub.slug}`} className="inline-flex h-10 items-center gap-2 border border-line bg-paper px-4 text-sm transition-colors hover:border-ink">
                    {sub.name}
                    <span className="text-xs tabular-nums text-mute">{sub.count}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </section>

      <section aria-labelledby="collection-products" className="container-page section-y-sm">
        <h2 id="collection-products" className="sr-only">
          {collection.title}
        </h2>
        <CatalogResults
          state={state}
          facets={facets}
          products={products}
          total={total}
          page={page}
          pageCount={pageCount}
          salesData={salesData}
          usdRate={usdRate}
          emptyAction={
            <Button href="/collections/new-arrivals" arrow>
              {t("collection.shopNewArrivals")}
            </Button>
          }
        />
      </section>
    </>
  );
}
