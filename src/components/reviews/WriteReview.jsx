"use client";

import { useState } from "react";
import { submitReviewAction } from "@/actions/feedback";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Drawer } from "@/components/ui/Drawer";
import { Field } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { Spinner } from "@/components/ui/Spinner";
import { useLocale, useT } from "@/i18n/I18nProvider";
import { REVIEW_BODY } from "@/config/feedback";
import { cn } from "@/utils/cn";
import { StarInput } from "./StarInput";
import { useFormToken } from "./useFormToken";

const EMPTY = { email: "", displayName: "", rating: 0, body: "", website: "" };

/**
 * "Write a review" button + short form in a dialog. No account needed: email (private),
 * star rating and the review; a display name is optional. Validation is repeated on the
 * server, which also applies rate limits and anti-bot checks.
 */
export function WriteReview({ productId, productName, className }) {
  const t = useT();
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null);
  const [status, setStatus] = useState("idle"); // idle | sending | done
  const [result, setResult] = useState(null);
  const { token, refresh } = useFormToken("review", open && status !== "done");

  const set = (changes) => setValues((current) => ({ ...current, ...changes }));
  const close = () => {
    setOpen(false);
    if (status === "done") {
      setValues(EMPTY);
      setStatus("idle");
      setResult(null);
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    if (status === "sending") return;
    const localErrors = {};
    if (!values.rating) localErrors.rating = [t("reviews.validation.rating")];
    if (!/^\S+@\S+\.\S+$/.test(values.email.trim())) localErrors.email = [t("validation.email")];
    if (values.body.trim().length < REVIEW_BODY.min) localErrors.body = [t("reviews.validation.body")];
    setErrors(localErrors);
    setMessage(null);
    if (Object.keys(localErrors).length) return;

    setStatus("sending");
    let response;
    try {
      response = await submitReviewAction({ ...values, productId, token, locale });
    } catch {
      response = { ok: false, message: t("errors.generic") };
    }
    if (response.ok) {
      setStatus("done");
      setResult(response.data?.status ?? "PENDING");
      return;
    }
    setStatus("idle");
    setErrors(response.fieldErrors ?? {});
    setMessage(response.message);
    if (response.code === "FORM_EXPIRED") refresh();
  };

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)} className={className}>
        <Icon name="edit" className="size-4" />
        {t("reviews.write")}
      </Button>

      <Drawer open={open} onClose={close} label={t("reviews.write")} side="modal" closeLabel={t("common.close")}>
        <div className="flex flex-col gap-6 p-6 pt-14 sm:p-8 sm:pt-14">
          {status === "done" ? (
            <div className="flex flex-col items-center gap-4 py-6 text-center" role="status">
              <span className="grid size-14 place-items-center rounded-full bg-success/10 text-success">
                <Icon name="check" className="size-7" strokeWidth={2} />
              </span>
              <h2 className="headline text-title">{t("reviews.thanksTitle")}</h2>
              <p className="max-w-sm text-sm leading-relaxed text-subtle">{t(result === "APPROVED" ? "reviews.thanksPublished" : "reviews.thanksPending")}</p>
              <Button onClick={close} className="mt-2">
                {t("common.close")}
              </Button>
            </div>
          ) : (
            <>
              <header className="flex flex-col gap-1.5">
                <h2 className="headline text-title">{t("reviews.write")}</h2>
                <p className="text-sm text-subtle">{productName}</p>
              </header>

              <form onSubmit={submit} noValidate className="flex flex-col gap-6">
                {message && !Object.keys(errors).length ? <Alert tone="error">{message}</Alert> : null}

                <div className="flex flex-col gap-2">
                  <p id="review-rating-label" className="eyebrow text-subtle">
                    {t("reviews.yourRating")} <span aria-hidden="true">*</span>
                  </p>
                  <StarInput name="rating" value={values.rating} onChange={(rating) => set({ rating })} error={errors.rating} labelId="review-rating-label" />
                  {errors.rating ? <p className="text-xs text-danger">{errors.rating[0]}</p> : null}
                </div>

                <div className="flex flex-col gap-2">
                  <label htmlFor="review-body" className="eyebrow text-subtle">
                    {t("reviews.yourReview")} <span aria-hidden="true">*</span>
                  </label>
                  <textarea
                    id="review-body"
                    name="body"
                    rows={5}
                    required
                    maxLength={REVIEW_BODY.max}
                    value={values.body}
                    onChange={(event) => set({ body: event.target.value })}
                    placeholder={t("reviews.bodyPlaceholder")}
                    aria-invalid={errors.body ? true : undefined}
                    aria-describedby={errors.body ? "review-body-error" : "review-body-count"}
                    className={cn("w-full resize-y border bg-paper p-3 text-base outline-none transition-colors focus:border-ink", errors.body ? "border-danger" : "border-line")}
                  />
                  <div className="flex justify-between gap-3 text-xs">
                    {errors.body ? (
                      <p id="review-body-error" className="text-danger">
                        {errors.body[0]}
                      </p>
                    ) : (
                      <span />
                    )}
                    <span id="review-body-count" className="tabular-nums text-mute">
                      {values.body.length}/{REVIEW_BODY.max}
                    </span>
                  </div>
                </div>

                <Field
                  label={`${t("reviews.email")} *`}
                  name="email"
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  required
                  value={values.email}
                  onChange={(event) => set({ email: event.target.value })}
                  error={errors.email}
                  hint={t("reviews.emailHint")}
                />
                <Field
                  label={t("reviews.displayName")}
                  name="displayName"
                  autoComplete="nickname"
                  maxLength={80}
                  value={values.displayName}
                  onChange={(event) => set({ displayName: event.target.value })}
                  error={errors.displayName}
                  hint={t("reviews.displayNameHint")}
                />

                {/* Honeypot: hidden from people and assistive tech; bots tend to fill it. */}
                <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
                  <label>
                    Website
                    <input type="text" name="website" tabIndex={-1} autoComplete="off" value={values.website} onChange={(event) => set({ website: event.target.value })} />
                  </label>
                </div>

                <Button type="submit" fullWidth disabled={status === "sending" || !token} aria-busy={status === "sending" || undefined}>
                  {status === "sending" ? <Spinner /> : null}
                  {t("reviews.submit")}
                </Button>
                <p className="text-center text-xs text-mute">{t("reviews.privacyNote")}</p>
              </form>
            </>
          )}
        </div>
      </Drawer>
    </>
  );
}
