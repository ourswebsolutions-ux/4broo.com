// Customer feedback (suggestions, complaints, website experience). No account needed.
import "server-only";
import { createHash } from "node:crypto";
import { feedbackConfig } from "../config/server.js";
import { getDb } from "../lib/db.js";
import { NotFoundError } from "../lib/errors.js";
import { validate } from "../lib/validation/index.js";
import { idSchema } from "../lib/validation/schemas/common.js";
import { feedbackInputSchema, feedbackUpdateSchema } from "../lib/validation/schemas/feedback.js";

const fingerprintOf = (email, message) => createHash("sha256").update(`${email}\n${message.toLowerCase().replace(/\s+/g, " ")}`).digest("hex");

/**
 * Store feedback. An identical message from the same email within the duplicate window
 * is not stored again (the visitor still sees success — a double click is not an error).
 * @returns {Promise<{ id: string, duplicate: boolean }>}
 */
export async function createFeedback(input, { ipHash = null, locale = "en" } = {}) {
  const data = validate(feedbackInputSchema, input);
  const db = getDb();
  const fingerprint = fingerprintOf(data.email, data.message);
  const existing = await db.customerFeedback.findFirst({
    where: { fingerprint, createdAt: { gte: new Date(Date.now() - feedbackConfig.duplicateWindowMs) } },
    select: { id: true },
  });
  if (existing) return { id: existing.id, duplicate: true };
  const created = await db.customerFeedback.create({ data: { ...data, fingerprint, ipHash, locale }, select: { id: true } });
  return { id: created.id, duplicate: false };
}

export async function listFeedbackForAdmin({ status, type, q, page = 1, pageSize = 25 } = {}) {
  const db = getDb();
  const term = q?.trim().slice(0, 80);
  const where = {
    ...(status && { status }),
    ...(type && { type }),
    ...(term && { OR: [{ email: { contains: term } }, { message: { contains: term } }] }),
  };
  const [items, total, counts] = await Promise.all([
    db.customerFeedback.findMany({ where, orderBy: { createdAt: "desc" }, take: pageSize, skip: (Math.max(1, page) - 1) * pageSize }),
    db.customerFeedback.count({ where }),
    db.customerFeedback.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  return {
    items,
    total,
    page: Math.max(1, page),
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
    statusCounts: Object.fromEntries(counts.map((row) => [row.status, row._count._all])),
  };
}

export async function updateFeedback(id, input) {
  const feedbackId = validate(idSchema, id);
  const data = validate(feedbackUpdateSchema, input);
  const { count } = await getDb().customerFeedback.updateMany({ where: { id: feedbackId }, data });
  if (!count) throw new NotFoundError("Feedback not found.");
}

export async function deleteFeedback(id) {
  const { count } = await getDb().customerFeedback.deleteMany({ where: { id: validate(idSchema, id) } });
  if (!count) throw new NotFoundError("Feedback not found.");
}

export async function countNewFeedback() {
  return getDb().customerFeedback.count({ where: { status: "NEW" } });
}
