"use client";

import { useSyncExternalStore } from "react";
import { useLocale } from "@/i18n/I18nProvider";
import { LOCALES } from "@/i18n/config";

const OPTIONS = { day: "numeric", month: "short", year: "numeric" };
const noopSubscribe = () => () => {};

/**
 * Timezone-aware date. Cached pages render the date in UTC (deterministic, no hydration
 * mismatch); after hydration it is re-formatted in the visitor's own timezone and language.
 */
export function LocalDate({ value, className }) {
  const locale = useLocale();
  const intlLocale = LOCALES[locale]?.htmlLang ?? "en";
  const date = new Date(value);
  // false during SSR and hydration, true afterwards — no effect, no extra render pass.
  const hydrated = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const text = new Intl.DateTimeFormat(intlLocale, hydrated ? OPTIONS : { ...OPTIONS, timeZone: "UTC" }).format(date);

  return (
    <time dateTime={date.toISOString()} className={className} suppressHydrationWarning>
      {text}
    </time>
  );
}
