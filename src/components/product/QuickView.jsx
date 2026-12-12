"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Drawer } from "@/components/ui/Drawer";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/LoadingState";
import { useLocale, useT } from "@/i18n/I18nProvider";
import { FavoriteButton } from "./FavoriteButton";
import { ProductGallery } from "./ProductGallery";
import { ProductPurchasePanel } from "./ProductPurchasePanel";
import { StarRating } from "./StarRating";

const QuickViewContext = createContext(null);

/**
 * One shared Quick View dialog for every product card. Product data (all images and
 * variants with their own price and stock) is loaded on demand from
 * GET /api/products/[slug], the same read model as the product page.
 */
export function QuickViewProvider({ children }) {
  const [slug, setSlug] = useState(null);
  const open = useCallback((nextSlug) => setSlug(nextSlug), []);
  const close = useCallback(() => setSlug(null), []);
  const value = useMemo(() => ({ open }), [open]);

  return (
    <QuickViewContext.Provider value={value}>
      {children}
      <QuickViewDialog slug={slug} onClose={close} />
    </QuickViewContext.Provider>
  );
}

/** `open(slug)` — or null outside the storefront (cards then link to the product page). */
export function useQuickView() {
  return useContext(QuickViewContext);
}

function QuickViewDialog({ slug, onClose }) {
  const t = useT();
  const locale = useLocale();
  const [attempt, setAttempt] = useState(0);
  // Results are keyed by request, so a new slug/locale/retry reads as "loading" without resetting state.
  const requestKey = slug ? `${slug}|${locale}|${attempt}` : null;
  const [state, setState] = useState({ status: "idle", product: null, key: null });

  useEffect(() => {
    if (!slug) return;
    const controller = new AbortController();
    const key = `${slug}|${locale}|${attempt}`;
    fetch(`/api/products/${encodeURIComponent(slug)}?locale=${locale}`, { signal: controller.signal })
      .then((response) => response.json())
      .then((payload) => {
        if (!payload.ok) throw new Error(payload.error?.message);
        setState({ status: "ready", product: payload.data, key });
      })
      .catch((error) => {
        if (error.name !== "AbortError") setState({ status: "error", product: null, key });
      });
    return () => controller.abort();
  }, [slug, locale, attempt]);

  const current = state.key === requestKey ? state : { status: "loading", product: null };
  const product = current.product;

  return (
    <Drawer open={Boolean(slug)} onClose={onClose} label={product?.name ?? t("product.quickView")} side="modal-wide" closeLabel={t("common.close")}>
      <div className="p-5 pt-16 sm:p-8 sm:pt-16 md:p-10">
        {current.status === "error" ? (
          <ErrorState
            title={t("errors.generic")}
            description={t("product.quickViewError")}
            action={
              <Button variant="secondary" size="sm" onClick={() => setAttempt((value) => value + 1)}>
                {t("common.tryAgain")}
              </Button>
            }
          />
        ) : !product ? (
          <div role="status" aria-label={t("common.loading")} className="grid gap-8 md:grid-cols-2">
            <Skeleton className="aspect-[4/5]" />
            <div className="flex flex-col gap-4">
              <Skeleton className="h-3 w-1/4" />
              <Skeleton className="h-8 w-3/4" />
              <Skeleton className="h-5 w-1/3" />
              <Skeleton className="mt-6 h-12 w-full" />
            </div>
          </div>
        ) : (
          <div className="grid gap-8 md:grid-cols-2 md:gap-10">
            <ProductGallery images={product.images} productName={product.name} />
            <div className="flex flex-col gap-6">
              <header className="flex flex-col gap-3">
                {product.brand || product.category ? <p className="eyebrow text-gold-deep">{product.brand ?? product.category.name}</p> : null}
                <div className="flex items-start justify-between gap-3">
                  <h2 className="headline text-title">{product.name}</h2>
                  <FavoriteButton productId={product.id} productName={product.name} className="-me-2 -mt-2 shrink-0" />
                </div>
                {product.rating.count ? (
                  <StarRating value={product.rating.average} count={product.rating.count} showValue label={t("reviews.ratingLabel", { rating: product.rating.average, count: product.rating.count })} />
                ) : null}
                {product.shortDescription ? <p dir="auto" className="text-sm leading-relaxed text-subtle">{product.shortDescription}</p> : null}
              </header>
              <ProductPurchasePanel product={product} whatsappNumber={null} onAdded={onClose} compact />
              <Button href={product.href} variant="link" arrow className="self-start" onClick={onClose}>
                {t("product.viewFullDetails")}
              </Button>
            </div>
          </div>
        )}
      </div>
    </Drawer>
  );
}
