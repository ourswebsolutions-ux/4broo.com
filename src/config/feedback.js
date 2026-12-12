// Public, dependency-free limits for review / feedback forms (shared by client and server).
export const FEEDBACK_TYPES = ["SUGGESTION", "COMPLAINT", "WEBSITE_EXPERIENCE", "OTHER"];
export const FEEDBACK_STATUSES = ["NEW", "IN_PROGRESS", "RESOLVED", "ARCHIVED"];
export const REVIEW_STATUSES = ["PENDING", "APPROVED", "REJECTED"];

export const REVIEW_BODY = { min: 10, max: 2000 };
export const FEEDBACK_MESSAGE = { min: 10, max: 3000 };
