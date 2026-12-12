"use client";

import { useEffect, useState } from "react";
import { useLocale, useT } from "@/i18n/I18nProvider";
import { ProductRail } from "./ProductRail";

const STORAGE_KEY = "4bro:recently-viewed";
const MAX_STORED = 20;
const MAX_SHOWN = 12;

function readIds() {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(value) ? value.filter((id) => typeof id === "string" && /^[a-z0-9]{1,64}$/i.test(id)) : [];
  } catch {
    return [];
  }
}

/**
 * Records this product as viewed (this browser only — nothing is sent to the server
 * except the ids to display) and shows the other recently viewed products, with live
 * prices and stock from GET /api/products. Unpublished products drop out automatically.
 */
export function RecentlyViewed({ productId }) {
  const t = useT();
  const locale = useLocale();
  const [products, setProducts] = useState([]);

  useEffect(() => {
    const previous = readIds().filter((id) => id !== productId);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([productId, ...previous].slice(0, MAX_STORED)));
    } catch {
      /* storage unavailable (private mode) — the section simply stays hidden */
    }
    const ids = previous.slice(0, MAX_SHOWN);
    if (!ids.length) return;

    const controller = new AbortController();
    fetch(`/api/products?ids=${ids.join(",")}&locale=${locale}`, { signal: controller.signal })
      .then((response) => response.json())
      .then((payload) => payload.ok && setProducts(payload.data.products))
      .catch(() => {});
    return () => controller.abort();
  }, [productId, locale]);

  if (!products.length) return null;
  return (
    <div className="border-t border-line">
      <div className="container-page section-y-sm">
        <ProductRail id="recently-viewed" title={t("product.recentlyViewed")} products={products} />
      </div>
    </div>
  );
}
