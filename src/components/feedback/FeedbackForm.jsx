"use client";

import { useState } from "react";
import { submitFeedbackAction } from "@/actions/feedback";
import { useFormToken } from "@/components/reviews/useFormToken";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { Spinner } from "@/components/ui/Spinner";
import { FEEDBACK_MESSAGE, FEEDBACK_TYPES } from "@/config/feedback";
import { useLocale, useT } from "@/i18n/I18nProvider";
import { cn } from "@/utils/cn";

const EMPTY = { email: "", type: "", message: "", website: "" };

/** Quick feedback form — email + message (type optional). No account needed. */
export function FeedbackForm() {
  const t = useT();
  const locale = useLocale();
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null);
  const [status, setStatus] = useState("idle"); // idle | sending | done
  const { token, refresh } = useFormToken("feedback", status !== "done");
  const set = (changes) => setValues((current) => ({ ...current, ...changes }));

  const submit = async (event) => {
    event.preventDefault();
    if (status === "sending") return;
    const localErrors = {};
    if (!/^\S+@\S+\.\S+$/.test(values.email.trim())) localErrors.email = [t("validation.email")];
    if (values.message.trim().length < FEEDBACK_MESSAGE.min) localErrors.message = [t("feedback.validation.message")];
    setErrors(localErrors);
    setMessage(null);
    if (Object.keys(localErrors).length) return;

    setStatus("sending");
    let response;
    try {
      response = await submitFeedbackAction({ ...values, token, locale });
    } catch {
      response = { ok: false, message: t("errors.generic") };
    }
    if (response.ok) {
      setStatus("done");
      setValues(EMPTY);
      return;
    }
    setStatus("idle");
    setErrors(response.fieldErrors ?? {});
    setMessage(response.message);
    if (response.code === "FORM_EXPIRED") refresh();
  };

  if (status === "done") {
    return (
      <div role="status" className="flex flex-col items-center gap-4 border border-line bg-paper px-6 py-12 text-center">
        <span className="grid size-14 place-items-center rounded-full bg-success/10 text-success">
          <Icon name="check" className="size-7" strokeWidth={2} />
        </span>
        <h2 className="headline text-title">{t("feedback.thanksTitle")}</h2>
        <p className="max-w-sm text-sm leading-relaxed text-subtle">{t("feedback.thanksText")}</p>
        <Button variant="secondary" size="sm" onClick={() => setStatus("idle")} className="mt-2">
          {t("feedback.another")}
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-7 border border-line bg-paper p-6 sm:p-8">
      {message && !Object.keys(errors).length ? <Alert tone="error">{message}</Alert> : null}

      <Field
        label={`${t("feedback.email")} *`}
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        value={values.email}
        onChange={(event) => set({ email: event.target.value })}
        error={errors.email}
        hint={t("feedback.emailHint")}
      />

      <fieldset className="flex flex-col gap-3">
        <legend className="eyebrow mb-3 text-subtle">{t("feedback.type")}</legend>
        <div className="flex flex-wrap gap-2">
          {FEEDBACK_TYPES.map((type) => {
            const active = values.type === type;
            return (
              <button
                key={type}
                type="button"
                aria-pressed={active}
                onClick={() => set({ type: active ? "" : type })}
                className={cn("h-10 border px-4 text-sm transition-colors", active ? "border-ink bg-ink text-paper" : "border-line hover:border-ink")}
              >
                {t(`feedback.types.${type}`)}
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="flex flex-col gap-2">
        <label htmlFor="feedback-message" className="eyebrow text-subtle">
          {t("feedback.message")} <span aria-hidden="true">*</span>
        </label>
        <textarea
          id="feedback-message"
          name="message"
          rows={6}
          required
          maxLength={FEEDBACK_MESSAGE.max}
          value={values.message}
          onChange={(event) => set({ message: event.target.value })}
          placeholder={t("feedback.messagePlaceholder")}
          aria-invalid={errors.message ? true : undefined}
          aria-describedby={errors.message ? "feedback-message-error" : undefined}
          className={cn("w-full resize-y border bg-paper p-3 text-base outline-none transition-colors focus:border-ink", errors.message ? "border-danger" : "border-line")}
        />
        <div className="flex justify-between gap-3 text-xs">
          {errors.message ? (
            <p id="feedback-message-error" className="text-danger">
              {errors.message[0]}
            </p>
          ) : (
            <span />
          )}
          <span className="tabular-nums text-mute">
            {values.message.length}/{FEEDBACK_MESSAGE.max}
          </span>
        </div>
      </div>

      {/* Honeypot: hidden from people and assistive tech; bots tend to fill it. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Website
          <input type="text" name="website" tabIndex={-1} autoComplete="off" value={values.website} onChange={(event) => set({ website: event.target.value })} />
        </label>
      </div>

      <Button type="submit" fullWidth disabled={status === "sending" || !token} aria-busy={status === "sending" || undefined}>
        {status === "sending" ? <Spinner /> : null}
        {t("feedback.submit")}
      </Button>
    </form>
  );
}
