// Validation for guest reviews and customer feedback (public, no account required).
import { z } from "zod";
import { FEEDBACK_MESSAGE, FEEDBACK_STATUSES, FEEDBACK_TYPES, REVIEW_BODY, REVIEW_STATUSES } from "../../../config/feedback.js";
import { emailSchema, idSchema } from "./common.js";

export { FEEDBACK_MESSAGE, FEEDBACK_STATUSES, FEEDBACK_TYPES, REVIEW_BODY, REVIEW_STATUSES };

export const reviewInputSchema = z.object({
  productId: idSchema,
  email: emailSchema,
  displayName: z
    .string()
    .trim()
    .max(80)
    .optional()
    .nullable()
    .transform((value) => value || null),
  rating: z.coerce.number().int().min(1).max(5),
  body: z.string().trim().min(REVIEW_BODY.min).max(REVIEW_BODY.max),
});

export const feedbackInputSchema = z.object({
  email: emailSchema,
  type: z.enum(FEEDBACK_TYPES).optional().default("OTHER"),
  message: z.string().trim().min(FEEDBACK_MESSAGE.min).max(FEEDBACK_MESSAGE.max),
});

export const reviewStatusSchema = z.enum(REVIEW_STATUSES);
export const feedbackUpdateSchema = z.object({
  status: z.enum(FEEDBACK_STATUSES),
  adminNote: z
    .string()
    .trim()
    .max(2000)
    .optional()
    .nullable()
    .transform((value) => value || null),
});
