"use client";

import { useState } from "react";
import { useT } from "@/i18n/I18nProvider";
import { cn } from "@/utils/cn";

const STAR = "M12 2.6l2.9 5.88 6.49.94-4.7 4.58 1.11 6.46L12 17.41l-5.8 3.05 1.11-6.46-4.7-4.58 6.49-.94z";

/** Accessible 1–5 star picker: a native radio group (arrow keys work) styled as stars. */
export function StarInput({ name, value, onChange, error, labelId }) {
  const t = useT();
  const [hover, setHover] = useState(0);
  const shown = hover || value;

  return (
    <div role="radiogroup" aria-labelledby={labelId} aria-invalid={error ? true : undefined} className="flex items-center gap-1" onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((stars) => (
        <label key={stars} className="cursor-pointer" onMouseEnter={() => setHover(stars)}>
          <input type="radio" name={name} value={stars} checked={value === stars} onChange={() => onChange(stars)} className="peer sr-only" required />
          <span className="sr-only">{t("reviews.starsLabel", { count: stars })}</span>
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            className={cn(
              "size-9 transition-[color,scale] duration-150 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-gold active:scale-90",
              stars <= shown ? "text-gold" : error ? "text-danger/30" : "text-line",
            )}
          >
            <path d={STAR} fill="currentColor" />
          </svg>
        </label>
      ))}
      <span className="ms-2 text-sm text-mute" aria-hidden="true">
        {shown ? t(`reviews.ratingWords.${shown}`) : ""}
      </span>
    </div>
  );
}
