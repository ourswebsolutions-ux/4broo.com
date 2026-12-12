import { LocalDate } from "@/components/common/LocalDate";
import { StarRating } from "@/components/product/StarRating";
import { Icon } from "@/components/ui/Icon";
import { WriteReview } from "./WriteReview";

/**
 * Product reviews: average, star breakdown, approved reviews (newest first) and the
 * "Write a review" entry point. Server-rendered from data that never includes emails.
 * "Verified purchase" appears only when the system confirmed a delivered order.
 *
 * @param {{ product: { id: string, name: string, rating: { average: number, count: number } }, reviews: { items: any[], total: number, breakdown: Record<number, number> }, t: Function }} props
 */
export function ReviewsSection({ product, reviews, t }) {
  const { average, count } = product.rating;
  const total = reviews.total || count;

  return (
    <section id="reviews" aria-labelledby="reviews-title" className="scroll-mt-40 border-t border-line">
      <div className="container-page section-y-sm grid gap-10 lg:grid-cols-12 lg:gap-14">
        <div className="flex flex-col gap-6 lg:col-span-4">
          <h2 id="reviews-title" className="headline text-[1.75rem] leading-tight sm:text-[2rem]">
            {t("reviews.title")}
          </h2>

          {total ? (
            <div className="flex flex-col gap-5">
              <div className="flex items-end gap-4">
                <p className="headline text-[3rem] leading-none tabular-nums">{average.toFixed(1)}</p>
                <div className="flex flex-col gap-1 pb-1">
                  <StarRating value={average} size="md" label={t("reviews.ratingLabel", { rating: average.toFixed(1), count: total })} />
                  <p className="text-sm text-mute">{t(total === 1 ? "reviews.basedOnOne" : "reviews.basedOn", { count: total })}</p>
                </div>
              </div>
              <ul className="flex flex-col gap-1.5" aria-label={t("reviews.breakdown")}>
                {[5, 4, 3, 2, 1].map((stars) => {
                  const value = reviews.breakdown[stars] ?? 0;
                  const percent = total ? Math.round((value / total) * 100) : 0;
                  return (
                    <li key={stars} className="flex items-center gap-3 text-sm">
                      <span className="w-10 shrink-0 tabular-nums text-subtle">{t("reviews.starsShort", { count: stars })}</span>
                      <span className="h-1.5 flex-1 overflow-hidden bg-line" aria-hidden="true">
                        <span className="block h-full bg-gold" style={{ width: `${percent}%` }} />
                      </span>
                      <span className="w-8 shrink-0 text-end text-xs tabular-nums text-mute">{value}</span>
                      <span className="sr-only">{t("reviews.breakdownRow", { stars, count: value })}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : (
            <p className="text-sm leading-relaxed text-subtle">{t("reviews.none")}</p>
          )}

          <div className="flex flex-col gap-2">
            <WriteReview productId={product.id} productName={product.name} className="self-start" />
            <p className="text-xs text-mute">{t("reviews.noAccountNeeded")}</p>
          </div>
        </div>

        <div className="lg:col-span-8">
          {reviews.items.length ? (
            <ul className="flex flex-col divide-y divide-line border-y border-line">
              {reviews.items.map((review) => (
                <li key={review.id} className="flex flex-col gap-3 py-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <StarRating value={review.rating} label={t("reviews.starsLabel", { count: review.rating })} />
                    <LocalDate value={review.createdAt} className="text-xs text-mute" />
                  </div>
                  <p dir="auto" className="whitespace-pre-line text-[0.9375rem] leading-relaxed text-ink">
                    {review.body}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-mute">
                    <span dir="auto" className="font-medium text-subtle">
                      {review.displayName || t("reviews.anonymous")}
                    </span>
                    {review.verifiedPurchase ? (
                      <span className="inline-flex items-center gap-1 text-success">
                        <Icon name="check" className="size-3.5" strokeWidth={2.2} />
                        {t("reviews.verified")}
                      </span>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>
    </section>
  );
}
