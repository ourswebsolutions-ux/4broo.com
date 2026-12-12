"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteFeedbackAction, updateFeedbackAction } from "@/actions/admin/reviews";
import { Button } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { Spinner } from "@/components/ui/Spinner";
import { useToast } from "@/components/ui/Toast";
import { FEEDBACK_STATUSES } from "@/config/feedback";

const LABELS = { NEW: "New", IN_PROGRESS: "In progress", RESOLVED: "Resolved", ARCHIVED: "Archived" };

/** Status + private note for one feedback entry, and delete. */
export function FeedbackActions({ feedback }) {
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const [status, setStatus] = useState(feedback.status);
  const [note, setNote] = useState(feedback.adminNote ?? "");
  const [pending, startTransition] = useTransition();
  const dirty = status !== feedback.status || note !== (feedback.adminNote ?? "");

  const save = () =>
    startTransition(async () => {
      try {
        if (toast.fromResult(await updateFeedbackAction(feedback.id, { status, adminNote: note }), "Feedback updated.")) router.refresh();
      } catch {
        toast.error("The feedback could not be updated. Check your connection and try again.");
      }
    });

  const remove = async () => {
    const ok = await confirm({ title: "Delete this feedback?", message: "It is removed permanently.", confirmLabel: "Delete", tone: "danger" });
    if (!ok) return;
    startTransition(async () => {
      try {
        if (toast.fromResult(await deleteFeedbackAction(feedback.id), "Feedback deleted.")) router.refresh();
      } catch {
        toast.error("The feedback could not be deleted. Check your connection and try again.");
      }
    });
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1.5 text-xs font-medium">
          Status
          <select value={status} onChange={(event) => setStatus(event.target.value)} className="h-10 border border-line bg-paper px-3 text-sm outline-none focus:border-ink">
            {FEEDBACK_STATUSES.map((value) => (
              <option key={value} value={value}>
                {LABELS[value]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-56 flex-1 flex-col gap-1.5 text-xs font-medium">
          Internal note (never shown to the customer)
          <input value={note} maxLength={2000} onChange={(event) => setNote(event.target.value)} className="h-10 border border-line bg-paper px-3 text-sm outline-none focus:border-ink" />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" disabled={!dirty || pending} onClick={save}>
          Save
        </Button>
        <Button size="sm" variant="ghost" disabled={pending} onClick={remove} className="text-danger">
          Delete
        </Button>
        {pending ? <Spinner label="Saving" className="text-mute" /> : null}
      </div>
    </div>
  );
}
