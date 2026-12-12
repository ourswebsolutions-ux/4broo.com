import { cn } from "@/utils/cn";

const STAR = "M12 2.6l2.9 5.88 6.49.94-4.7 4.58 1.11 6.46L12 17.41l-5.8 3.05 1.11-6.46-4.7-4.58 6.49-.94z";

function Stars({ className }) {
  return (
    <span className={cn("flex", className)} aria-hidden="true">
      {Array.from({ length: 5 }, (_, index) => (
        <svg key={index} viewBox="0 0 24 24" className="size-[1em] shrink-0">
          <path d={STAR} fill="currentColor" />
        </svg>
      ))}
    </span>
  );
}

/**
 * Read-only star rating (supports fractions, e.g. 4.3). Purely presentational:
 * the accessible label ("4.3 out of 5 stars, 12 reviews") is passed in already translated.
 *
 * @param {{ value: number, count?: number, label: string, size?: "sm"|"md"|"lg", showValue?: boolean, className?: string }} props
 */
export function StarRating({ value, count, label, size = "sm", showValue = false, className }) {
  const percent = Math.max(0, Math.min(100, (Number(value) / 5) * 100));
  return (
    <span role="img" aria-label={label} className={cn("inline-flex items-center gap-1.5", size === "lg" ? "text-xl" : size === "md" ? "text-base" : "text-[0.8125rem]", className)}>
      <span className="relative inline-flex">
        <Stars className="text-line" />
        <span className="absolute inset-y-0 start-0 overflow-hidden" style={{ width: `${percent}%` }}>
          <Stars className="text-gold" />
        </span>
      </span>
      {showValue ? <span aria-hidden="true" className="text-[0.8125em] font-medium tabular-nums text-ink">{Number(value).toFixed(1)}</span> : null}
      {typeof count === "number" ? <span aria-hidden="true" className="text-[0.8125em] tabular-nums text-mute">({count})</span> : null}
    </span>
  );
}
