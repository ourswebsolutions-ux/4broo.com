"use server";

// Public review & feedback submissions — no sign-in required.
// Defences: signed form token (min fill time + expiry), honeypot, rate limits per IP and
// per email, server-side validation, text sanitising, link-spam check, one review per
// email per product. Emails are never returned to the browser.
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { feedbackConfig } from "@/config/server";
import { DEFAULT_LOCALE, isSupportedLocale } from "@/i18n/config";
import { getTranslator } from "@/i18n/server";
import { customerFailure } from "@/lib/actions";
import { getClientIp, getCurrentUser } from "@/lib/auth/session";
import { rateLimit } from "@/lib/security/rate-limit";
import { hashIp, issueFormToken, looksLikeSpam, sanitizeText, verifyFormToken } from "@/lib/security/spam";
import { safeValidate } from "@/lib/validation";
import { feedbackInputSchema, reviewInputSchema } from "@/lib/validation/schemas/feedback";
import { createFeedback } from "@/services/feedbackService";
import { createReview } from "@/services/reviewService";

const FORM_PURPOSES = ["review", "feedback"];

const FIELD_MESSAGES = {
  email: "validation.email",
  rating: "reviews.validation.rating",
  body: "reviews.validation.body",
  displayName: "reviews.validation.name",
  message: "feedback.validation.message",
  type: "validation.invalid",
};

const localeOf = (value) => (isSupportedLocale(value) ? value : DEFAULT_LOCALE);
const str = (value) => (typeof value === "string" ? value : "");

function fieldErrorsOf(error, t) {
  return Object.fromEntries(Object.keys(error).map((field) => [field, [t(FIELD_MESSAGES[field] ?? "validation.invalid")]]));
}

/** Token issued when a form is opened; required to submit (bots posting directly fail). */
export async function getFormTokenAction(purpose) {
  if (!FORM_PURPOSES.includes(purpose)) return { ok: false };
  try {
    return { ok: true, token: issueFormToken(purpose) };
  } catch {
    return { ok: false };
  }
}

/** Shared gate: honeypot, token and IP rate limit. Returns a failure envelope or null. */
async function screen(purpose, input, t, ipLimit) {
  // Honeypot filled → pretend success so the bot learns nothing.
  if (str(input?.website)) return { ok: true, data: { status: "PENDING" } };
  if (!verifyFormToken(purpose, input?.token)) return { ok: false, code: "FORM_EXPIRED", message: t("forms.tokenExpired") };
  const ip = getClientIp(await headers());
  if (ip) rateLimit(`${purpose}:ip:${ip}`, ipLimit);
  return null;
}

/**
 * Submit a product review.
 * @param {{ productId, email, displayName?, rating, body, token, website?, locale }} input
 */
export async function submitReviewAction(input) {
  const locale = localeOf(input?.locale);
  const t = await getTranslator(locale);
  try {
    const blocked = await screen("review", input, t, feedbackConfig.rateLimit.reviewPerIp);
    if (blocked) return blocked;

    const parsed = safeValidate(reviewInputSchema, {
      productId: str(input.productId),
      email: str(input.email).trim(),
      displayName: sanitizeText(input.displayName).slice(0, 80),
      rating: input.rating,
      body: sanitizeText(input.body),
    });
    if (!parsed.success) return { ok: false, code: "VALIDATION_ERROR", message: t("validation.form"), fieldErrors: fieldErrorsOf(parsed.fieldErrors, t) };
    if (looksLikeSpam(parsed.data.body)) return { ok: false, code: "VALIDATION_ERROR", message: t("forms.tooManyLinks"), fieldErrors: { body: [t("forms.tooManyLinks")] } };

    rateLimit(`review:email:${parsed.data.email}`, feedbackConfig.rateLimit.reviewPerEmail);

    // A signed-in customer may earn the verified-purchase label; guests never do.
    const user = await getCurrentUser().catch(() => null);
    const ip = getClientIp(await headers());
    const review = await createReview(parsed.data, { userId: user?.role === "CUSTOMER" ? user.id : null, ipHash: hashIp(ip), locale });
    if (review.status === "APPROVED") revalidatePath("/[locale]/products/[slug]", "page");
    return { ok: true, data: { status: review.status } };
  } catch (error) {
    return customerFailure(error, "submit review", t);
  }
}

/**
 * Submit website / service feedback.
 * @param {{ email, type?, message, token, website?, locale }} input
 */
export async function submitFeedbackAction(input) {
  const locale = localeOf(input?.locale);
  const t = await getTranslator(locale);
  try {
    const blocked = await screen("feedback", input, t, feedbackConfig.rateLimit.feedbackPerIp);
    if (blocked) return blocked;

    const parsed = safeValidate(feedbackInputSchema, {
      email: str(input.email).trim(),
      type: str(input.type) || undefined,
      message: sanitizeText(input.message),
    });
    if (!parsed.success) return { ok: false, code: "VALIDATION_ERROR", message: t("validation.form"), fieldErrors: fieldErrorsOf(parsed.fieldErrors, t) };
    if (looksLikeSpam(parsed.data.message)) return { ok: false, code: "VALIDATION_ERROR", message: t("forms.tooManyLinks"), fieldErrors: { message: [t("forms.tooManyLinks")] } };

    rateLimit(`feedback:email:${parsed.data.email}`, feedbackConfig.rateLimit.feedbackPerEmail);
    const ip = getClientIp(await headers());
    await createFeedback(parsed.data, { ipHash: hashIp(ip), locale });
    return { ok: true, data: null };
  } catch (error) {
    return customerFailure(error, "submit feedback", t);
  }
}
