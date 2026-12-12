// Lightweight anti-bot protection for public, no-login forms (reviews, feedback).
//
//  1. Form token — an HMAC-signed timestamp issued when the form opens. Submissions
//     faster than a human could type, or with an expired/forged token, are refused.
//  2. Honeypot — a visually hidden field real visitors never fill.
//  3. Content heuristics — link-stuffing is rejected.
// Rate limiting (per IP and per email) is applied by the callers.
import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { feedbackConfig } from "../../config/server.js";
import { getAuthEnv } from "../env.js";

const key = (purpose) => `${getAuthEnv().AUTH_SECRET}:form:${purpose}`;
const sign = (purpose, issuedAt) => createHmac("sha256", key(purpose)).update(String(issuedAt)).digest("base64url");

/** Issue a token for a form ("review" | "feedback"). */
export function issueFormToken(purpose) {
  const issuedAt = Date.now();
  return `${issuedAt.toString(36)}.${sign(purpose, issuedAt)}`;
}

/** True when the token is genuine, at least minAgeMs old and not expired. */
export function verifyFormToken(purpose, token) {
  if (typeof token !== "string" || token.length > 120) return false;
  const [stamp, signature] = token.split(".");
  const issuedAt = Number.parseInt(stamp ?? "", 36);
  if (!Number.isFinite(issuedAt) || !signature) return false;
  const expected = Buffer.from(sign(purpose, issuedAt));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return false;
  const age = Date.now() - issuedAt;
  return age >= feedbackConfig.formToken.minAgeMs && age <= feedbackConfig.formToken.maxAgeMs;
}

/** HMAC of the client IP: lets admins spot abuse from one source without storing the address. */
export function hashIp(ip) {
  return ip ? createHmac("sha256", `${getAuthEnv().AUTH_SECRET}:ip`).update(ip).digest("hex") : null;
}

/**
 * Normalise free text from the public: strip control / zero-width characters and
 * HTML tags, collapse runs of blank lines and spaces. (Output is always rendered as
 * escaped text by React; this keeps stored content clean.)
 */
export function sanitizeText(value) {
  return String(value ?? "")
    .normalize("NFC")
    .replace(/<[^>]*>/g, " ")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200D\u2060\uFEFF]/g, "")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Link-stuffed text is treated as spam. */
export function looksLikeSpam(text) {
  const links = String(text).match(/(https?:\/\/|www\.)/gi)?.length ?? 0;
  return links > 2;
}
