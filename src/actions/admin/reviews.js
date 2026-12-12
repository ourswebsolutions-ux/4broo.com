"use server";

// Review & feedback moderation. Every action is re-authorised server-side via runAdminAction.
import { revalidatePath } from "next/cache";
import { revalidateStorefront, runAdminAction } from "@/lib/actions";
import { deleteFeedback, updateFeedback } from "@/services/feedbackService";
import { deleteReview, setReviewStatus } from "@/services/reviewService";

/** Approve / reject a review; the product's rating and pages are refreshed. */
export async function setReviewStatusAction(reviewId, status) {
  return runAdminAction("moderate review", async () => {
    await setReviewStatus(reviewId, status);
    revalidatePath("/admin/reviews");
    revalidateStorefront();
  });
}

export async function deleteReviewAction(reviewId) {
  return runAdminAction("delete review", async () => {
    await deleteReview(reviewId);
    revalidatePath("/admin/reviews");
    revalidateStorefront();
  });
}

export async function updateFeedbackAction(feedbackId, input) {
  return runAdminAction("update feedback", async () => {
    await updateFeedback(feedbackId, input);
    revalidatePath("/admin/feedback");
  });
}

export async function deleteFeedbackAction(feedbackId) {
  return runAdminAction("delete feedback", async () => {
    await deleteFeedback(feedbackId);
    revalidatePath("/admin/feedback");
  });
}
