import Link from "next/link";
import { ReviewActions } from "@/components/admin/reviews/ReviewActions";
import { StatusBadge } from "@/components/admin/ui";
import { EmptyState } from "@/components/ui/EmptyState";
import { feedbackConfig } from "@/config/server";
import { REVIEW_STATUSES } from "@/config/feedback";
import { requireAdmin } from "@/lib/auth/guards";
import { listReviewedProducts, listReviewsForAdmin } from "@/services/reviewService";
import { cn } from "@/utils/cn";

export const metadata = { title: "Reviews" };

const dateTime = (value) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(value);
const stars = (count) => "★".repeat(count) + "☆".repeat(5 - count);

function hrefWith(current, changes) {
  const params = new URLSearchParams({ ...current, ...changes });
  for (const [key, value] of [...params]) if (!value || (key === "page" && value === "1")) params.delete(key);
  const query = params.toString();
  return `/admin/reviews${query ? `?${query}` : ""}`;
}

/** Moderation queue for guest product reviews. Emails are visible here only (support use). */
export default async function AdminReviewsPage({ searchParams }) {
  await requireAdmin();
  const params = await searchParams;
  const current = {
    status: REVIEW_STATUSES.includes(params.status) ? params.status : params.status === "all" ? "all" : "PENDING",
    product: typeof params.product === "string" && /^[a-z0-9]{1,64}$/i.test(params.product) ? params.product : "",
    rating: ["1", "2", "3", "4", "5"].includes(params.rating) ? params.rating : "",
    q: typeof params.q === "string" ? params.q.slice(0, 80) : "",
    page: String(Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1)),
  };
  const [{ items, total, page, pageCount, statusCounts }, products] = await Promise.all([
    listReviewsForAdmin({
      status: current.status === "all" ? undefined : current.status,
      productId: current.product || undefined,
      rating: current.rating ? Number(current.rating) : undefined,
      q: current.q || undefined,
      page: Number(current.page),
    }),
    listReviewedProducts(),
  ]);
  const allCount = Object.values(statusCounts).reduce((sum, n) => sum + n, 0);
  const tabs = [
    ...REVIEW_STATUSES.map((status) => ({ value: status, label: status.charAt(0) + status.slice(1).toLowerCase(), count: statusCounts[status] ?? 0 })),
    { value: "all", label: "All", count: allCount },
  ];

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <p className="eyebrow text-mute">Customers</p>
        <h1 className="font-display text-display-sm font-light">Reviews</h1>
        <p className="text-sm text-subtle">
          Guests can review without an account.{" "}
          {feedbackConfig.reviewsRequireApproval
            ? "New reviews appear on the store only after you approve them."
            : "Moderation is off (REVIEWS_REQUIRE_APPROVAL=false): reviews are published immediately — you can still unpublish or delete them."}{" "}
          Reviewer emails are private and never shown publicly.
        </p>
      </header>

      <nav aria-label="Filter by status" className="-mb-2 flex gap-1 overflow-x-auto border-b border-line">
        {tabs.map((tab) => {
          const active = current.status === tab.value;
          return (
            <Link
              key={tab.value}
              href={hrefWith(current, { status: tab.value, page: "1" })}
              aria-current={active ? "page" : undefined}
              className={cn("eyebrow -mb-px whitespace-nowrap border-b-2 px-4 py-3", active ? "border-ink text-ink" : "border-transparent text-mute hover:text-ink")}
            >
              {tab.label} <span className="tabular-nums text-mute">({tab.count})</span>
            </Link>
          );
        })}
      </nav>

      <form method="get" action="/admin/reviews" className="flex flex-wrap items-end gap-3">
        <input type="hidden" name="status" value={current.status} />
        <label className="flex min-w-56 flex-1 flex-col gap-2">
          <span className="eyebrow text-subtle">Search</span>
          <input type="search" name="q" defaultValue={current.q} placeholder="Email, name, product or text" className="h-11 border border-line bg-paper px-3 text-sm outline-none focus:border-ink" />
        </label>
        <label className="flex min-w-48 flex-col gap-2">
          <span className="eyebrow text-subtle">Product</span>
          <select name="product" defaultValue={current.product} className="h-11 border border-line bg-paper px-3 text-sm outline-none focus:border-ink">
            <option value="">All products</option>
            {products.map((product) => (
              <option key={product.id} value={product.id}>
                {product.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-2">
          <span className="eyebrow text-subtle">Rating</span>
          <select name="rating" defaultValue={current.rating} className="h-11 border border-line bg-paper px-3 text-sm outline-none focus:border-ink">
            <option value="">Any</option>
            {[5, 4, 3, 2, 1].map((value) => (
              <option key={value} value={value}>
                {value} star{value === 1 ? "" : "s"}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="eyebrow h-11 bg-ink px-6 text-paper hover:bg-ink-soft">
          Filter
        </button>
        {current.q || current.product || current.rating ? (
          <Link href={hrefWith({ status: current.status }, {})} className="eyebrow flex h-11 items-center px-3 text-mute hover:text-ink">
            Clear
          </Link>
        ) : null}
      </form>

      {items.length ? (
        <ul className="flex flex-col gap-4">
          {items.map((review) => (
            <li key={review.id} className="flex flex-col gap-4 border border-line bg-paper p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex flex-col gap-1">
                  <Link href={`/admin/products/${review.product.id}`} className="font-medium underline decoration-line underline-offset-4 hover:decoration-ink">
                    {review.product.name}
                  </Link>
                  <p className="text-xs text-mute">{dateTime(review.createdAt)}</p>
                </div>
                <div className="flex items-center gap-2">
                  {review.verifiedPurchase ? <span className="eyebrow bg-success/10 px-2 py-1 !text-[0.625rem] text-success">verified purchase</span> : null}
                  <StatusBadge status={review.status} />
                </div>
              </div>
              <p className="text-lg tracking-widest text-gold-deep" aria-label={`${review.rating} out of 5 stars`}>
                {stars(review.rating)}
              </p>
              <p dir="auto" className="whitespace-pre-line text-sm leading-relaxed">
                {review.body}
              </p>
              <dl className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-subtle">
                <div className="flex gap-1.5">
                  <dt className="text-mute">Name:</dt>
                  <dd dir="auto">{review.displayName || "— (shown as anonymous)"}</dd>
                </div>
                <div className="flex gap-1.5">
                  <dt className="text-mute">Email (private):</dt>
                  <dd>
                    <a href={`mailto:${review.email}`} className="underline underline-offset-2">
                      {review.email}
                    </a>
                  </dd>
                </div>
                <div className="flex gap-1.5">
                  <dt className="text-mute">Language:</dt>
                  <dd>{review.locale}</dd>
                </div>
              </dl>
              <ReviewActions review={{ id: review.id, status: review.status }} />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="No reviews here" description={current.status === "PENDING" ? "Nothing is waiting for moderation." : "No reviews match these filters."} />
      )}

      {pageCount > 1 ? (
        <nav aria-label="Pagination" className="flex items-center justify-between gap-4">
          {page > 1 ? (
            <Link href={hrefWith(current, { page: String(page - 1) })} className="eyebrow border border-ink px-5 py-3 hover:bg-ink hover:text-paper">
              Previous
            </Link>
          ) : (
            <span />
          )}
          <p className="text-sm text-mute">
            Page {page} of {pageCount} · {total} reviews
          </p>
          {page < pageCount ? (
            <Link href={hrefWith(current, { page: String(page + 1) })} className="eyebrow border border-ink px-5 py-3 hover:bg-ink hover:text-paper">
              Next
            </Link>
          ) : (
            <span />
          )}
        </nav>
      ) : null}
    </div>
  );
}
