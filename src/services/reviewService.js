// Product reviews (guests welcome — no account needed). Server-only.
//
// Privacy: reviewer emails are stored for moderation and support only. Storefront
// reads below never select `email`.
// Integrity: one review per email per product; "verified purchase" is set only when a
// SIGNED-IN customer reviews a product from one of their own delivered orders — an
// email typed into a public form proves nothing, so guests are never marked verified.
import "server-only";
import { feedbackConfig } from "../config/server.js";
import { getDb, withTransaction } from "../lib/db.js";
import { ConflictError, NotFoundError } from "../lib/errors.js";
import { validate } from "../lib/validation/index.js";
import { idSchema } from "../lib/validation/schemas/common.js";
import { reviewInputSchema, reviewStatusSchema } from "../lib/validation/schemas/feedback.js";

/** Recompute Product.ratingAverage / ratingCount from APPROVED reviews (inside a transaction). */
export async function recalculateProductRating(tx, productId) {
  const { _avg, _count } = await tx.productReview.aggregate({ where: { productId, status: "APPROVED" }, _avg: { rating: true }, _count: { _all: true } });
  const average = _count._all ? Math.round((_avg.rating ?? 0) * 100) / 100 : 0;
  await tx.product.update({ where: { id: productId }, data: { ratingAverage: average.toFixed(2), ratingCount: _count._all } });
}

/**
 * Store a review. Status is PENDING while moderation is on (default), else APPROVED.
 * @param {object} input  validated by reviewInputSchema (text already sanitised by the caller)
 * @param {{ userId?: string | null, ipHash?: string | null, locale?: string }} context
 * @returns {Promise<{ id: string, status: "PENDING" | "APPROVED" }>}
 */
export async function createReview(input, { userId = null, ipHash = null, locale = "en" } = {}) {
  const data = validate(reviewInputSchema, input);
  const status = feedbackConfig.reviewsRequireApproval ? "PENDING" : "APPROVED";

  try {
    return await withTransaction(async (tx) => {
      const product = await tx.product.findFirst({ where: { id: data.productId, status: "PUBLISHED" }, select: { id: true } });
      if (!product) throw new NotFoundError("Product not found.");

      const verifiedPurchase = userId
        ? (await tx.orderItem.count({ where: { productId: data.productId, order: { userId, status: "DELIVERED" } } })) > 0
        : false;

      const review = await tx.productReview.create({
        data: { ...data, status, verifiedPurchase, userId, ipHash, locale },
        select: { id: true, status: true },
      });
      if (status === "APPROVED") await recalculateProductRating(tx, data.productId);
      return review;
    });
  } catch (error) {
    if (error?.code === "P2002") throw new ConflictError("You have already reviewed this product.").localized("reviews.alreadyReviewed");
    throw error;
  }
}

// ─── Storefront reads (no emails) ────────────────────────────────────────────

const PUBLIC_SELECT = { id: true, displayName: true, rating: true, body: true, verifiedPurchase: true, createdAt: true };

/** Approved reviews, newest first, plus the star breakdown. */
export async function getPublicReviews(productId, { take = 20, skip = 0 } = {}) {
  const db = getDb();
  const where = { productId, status: "APPROVED" };
  const [items, total, groups] = await Promise.all([
    db.productReview.findMany({ where, orderBy: { createdAt: "desc" }, take, skip, select: PUBLIC_SELECT }),
    db.productReview.count({ where }),
    db.productReview.groupBy({ by: ["rating"], where, _count: { _all: true } }),
  ]);
  const breakdown = Object.fromEntries([5, 4, 3, 2, 1].map((stars) => [stars, groups.find((row) => row.rating === stars)?._count._all ?? 0]));
  return { items, total, breakdown };
}

// ─── Admin ───────────────────────────────────────────────────────────────────

/** Moderation list with filters (status, product, rating, text) and pagination. Includes emails (admin only). */
export async function listReviewsForAdmin({ status, productId, rating, q, page = 1, pageSize = 25 } = {}) {
  const db = getDb();
  const term = q?.trim().slice(0, 80);
  const where = {
    ...(status && { status }),
    ...(productId && { productId }),
    ...(rating && { rating }),
    ...(term && { OR: [{ email: { contains: term } }, { displayName: { contains: term } }, { body: { contains: term } }, { product: { name: { contains: term } } }] }),
  };
  const [items, total, counts] = await Promise.all([
    db.productReview.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: pageSize,
      skip: (Math.max(1, page) - 1) * pageSize,
      include: { product: { select: { id: true, name: true, slug: true } } },
    }),
    db.productReview.count({ where }),
    db.productReview.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  return {
    items,
    total,
    page: Math.max(1, page),
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
    statusCounts: Object.fromEntries(counts.map((row) => [row.status, row._count._all])),
  };
}

/** Products that have reviews (for the admin product filter). */
export async function listReviewedProducts() {
  const rows = await getDb().productReview.groupBy({ by: ["productId"], _count: { _all: true } });
  if (!rows.length) return [];
  const products = await getDb().product.findMany({ where: { id: { in: rows.map((row) => row.productId) } }, select: { id: true, name: true }, orderBy: { name: "asc" } });
  return products;
}

export async function setReviewStatus(id, status) {
  const reviewId = validate(idSchema, id);
  const next = validate(reviewStatusSchema, status);
  return withTransaction(async (tx) => {
    const review = await tx.productReview.findUnique({ where: { id: reviewId }, select: { productId: true } });
    if (!review) throw new NotFoundError("Review not found.");
    await tx.productReview.update({ where: { id: reviewId }, data: { status: next, moderatedAt: new Date() } });
    await recalculateProductRating(tx, review.productId);
    return { productId: review.productId };
  });
}

export async function deleteReview(id) {
  const reviewId = validate(idSchema, id);
  return withTransaction(async (tx) => {
    const review = await tx.productReview.findUnique({ where: { id: reviewId }, select: { productId: true } });
    if (!review) throw new NotFoundError("Review not found.");
    await tx.productReview.delete({ where: { id: reviewId } });
    await recalculateProductRating(tx, review.productId);
    return { productId: review.productId };
  });
}

/** Pending count for the admin navigation badge / dashboard. */
export async function countPendingReviews() {
  return getDb().productReview.count({ where: { status: "PENDING" } });
}
