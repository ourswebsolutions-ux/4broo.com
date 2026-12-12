import Link from "next/link";
import { FeedbackActions } from "@/components/admin/reviews/FeedbackActions";
import { StatusBadge } from "@/components/admin/ui";
import { EmptyState } from "@/components/ui/EmptyState";
import { FEEDBACK_STATUSES, FEEDBACK_TYPES } from "@/config/feedback";
import { requireAdmin } from "@/lib/auth/guards";
import { listFeedbackForAdmin } from "@/services/feedbackService";
import { cn } from "@/utils/cn";

export const metadata = { title: "Feedback" };

const dateTime = (value) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(value);
const TYPE_LABELS = { SUGGESTION: "Suggestion", COMPLAINT: "Complaint", WEBSITE_EXPERIENCE: "Website experience", OTHER: "Other" };
const STATUS_LABELS = { NEW: "New", IN_PROGRESS: "In progress", RESOLVED: "Resolved", ARCHIVED: "Archived" };

function hrefWith(current, changes) {
  const params = new URLSearchParams({ ...current, ...changes });
  for (const [key, value] of [...params]) if (!value || (key === "page" && value === "1")) params.delete(key);
  const query = params.toString();
  return `/admin/feedback${query ? `?${query}` : ""}`;
}

/** Customer feedback inbox (submitted from /feedback without an account). */
export default async function AdminFeedbackPage({ searchParams }) {
  await requireAdmin();
  const params = await searchParams;
  const current = {
    status: FEEDBACK_STATUSES.includes(params.status) ? params.status : "",
    type: FEEDBACK_TYPES.includes(params.type) ? params.type : "",
    q: typeof params.q === "string" ? params.q.slice(0, 80) : "",
    page: String(Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1)),
  };
  const { items, total, page, pageCount, statusCounts } = await listFeedbackForAdmin({
    status: current.status || undefined,
    type: current.type || undefined,
    q: current.q || undefined,
    page: Number(current.page),
  });
  const allCount = Object.values(statusCounts).reduce((sum, n) => sum + n, 0);
  const tabs = [{ value: "", label: "All", count: allCount }, ...FEEDBACK_STATUSES.map((status) => ({ value: status, label: STATUS_LABELS[status], count: statusCounts[status] ?? 0 }))];

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <p className="eyebrow text-mute">Customers</p>
        <h1 className="font-display text-display-sm font-light">Feedback</h1>
        <p className="text-sm text-subtle">Suggestions, complaints and website feedback sent from the store’s feedback page. Emails are private — use them only to reply.</p>
      </header>

      <nav aria-label="Filter by status" className="-mb-2 flex gap-1 overflow-x-auto border-b border-line">
        {tabs.map((tab) => {
          const active = current.status === tab.value;
          return (
            <Link
              key={tab.label}
              href={hrefWith(current, { status: tab.value, page: "1" })}
              aria-current={active ? "page" : undefined}
              className={cn("eyebrow -mb-px whitespace-nowrap border-b-2 px-4 py-3", active ? "border-ink text-ink" : "border-transparent text-mute hover:text-ink")}
            >
              {tab.label} <span className="tabular-nums text-mute">({tab.count})</span>
            </Link>
          );
        })}
      </nav>

      <form method="get" action="/admin/feedback" className="flex flex-wrap items-end gap-3">
        {current.status ? <input type="hidden" name="status" value={current.status} /> : null}
        <label className="flex min-w-56 flex-1 flex-col gap-2">
          <span className="eyebrow text-subtle">Search</span>
          <input type="search" name="q" defaultValue={current.q} placeholder="Email or message text" className="h-11 border border-line bg-paper px-3 text-sm outline-none focus:border-ink" />
        </label>
        <label className="flex min-w-48 flex-col gap-2">
          <span className="eyebrow text-subtle">Type</span>
          <select name="type" defaultValue={current.type} className="h-11 border border-line bg-paper px-3 text-sm outline-none focus:border-ink">
            <option value="">All types</option>
            {FEEDBACK_TYPES.map((type) => (
              <option key={type} value={type}>
                {TYPE_LABELS[type]}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="eyebrow h-11 bg-ink px-6 text-paper hover:bg-ink-soft">
          Filter
        </button>
        {current.q || current.type ? (
          <Link href={hrefWith({ status: current.status }, {})} className="eyebrow flex h-11 items-center px-3 text-mute hover:text-ink">
            Clear
          </Link>
        ) : null}
      </form>

      {items.length ? (
        <ul className="flex flex-col gap-4">
          {items.map((item) => (
            <li key={item.id} className="flex flex-col gap-4 border border-line bg-paper p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex flex-col gap-1">
                  <a href={`mailto:${item.email}`} className="font-medium underline decoration-line underline-offset-4 hover:decoration-ink">
                    {item.email}
                  </a>
                  <p className="text-xs text-mute">
                    {dateTime(item.createdAt)} · {TYPE_LABELS[item.type]} · {item.locale}
                  </p>
                </div>
                <StatusBadge status={item.status} />
              </div>
              <p dir="auto" className="whitespace-pre-line text-sm leading-relaxed">
                {item.message}
              </p>
              <FeedbackActions feedback={{ id: item.id, status: item.status, adminNote: item.adminNote }} />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="No feedback here" description="Feedback that customers send will appear here." />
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
            Page {page} of {pageCount} · {total} messages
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
