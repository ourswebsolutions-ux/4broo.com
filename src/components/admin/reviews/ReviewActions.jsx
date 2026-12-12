"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { deleteReviewAction, setReviewStatusAction } from "@/actions/admin/reviews";
import { Button } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { Spinner } from "@/components/ui/Spinner";
import { useToast } from "@/components/ui/Toast";

/** Approve / reject / delete one review. Approving publishes it and updates the product rating. */
export function ReviewActions({ review }) {
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const [pending, startTransition] = useTransition();

  const run = (action, success) =>
    startTransition(async () => {
      try {
        if (toast.fromResult(await action(), success)) router.refresh();
      } catch {
        toast.error("The review could not be updated. Check your connection and try again.");
      }
    });

  const remove = async () => {
    const ok = await confirm({ title: "Delete this review?", message: "It is removed permanently and the product rating is recalculated.", confirmLabel: "Delete review", tone: "danger" });
    if (ok) run(() => deleteReviewAction(review.id), "Review deleted.");
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      {pending ? <Spinner label="Updating" className="text-mute" /> : null}
      {review.status !== "APPROVED" ? (
        <Button size="sm" disabled={pending} onClick={() => run(() => setReviewStatusAction(review.id, "APPROVED"), "Review approved and published.")}>
          Approve
        </Button>
      ) : null}
      {review.status !== "REJECTED" ? (
        <Button size="sm" variant="secondary" disabled={pending} onClick={() => run(() => setReviewStatusAction(review.id, "REJECTED"), review.status === "APPROVED" ? "Review unpublished." : "Review rejected.")}>
          {review.status === "APPROVED" ? "Unpublish" : "Reject"}
        </Button>
      ) : null}
      <Button size="sm" variant="ghost" disabled={pending} onClick={remove} className="text-danger">
        Delete
      </Button>
    </div>
  );
}
