"use client";

import { useCallback, useEffect, useState } from "react";
import { getFormTokenAction } from "@/actions/feedback";

/** Fetches the anti-bot form token when the form becomes active; `refresh()` after a failure. */
export function useFormToken(purpose, active = true) {
  const [token, setToken] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    getFormTokenAction(purpose)
      .then((result) => !cancelled && setToken(result?.ok ? result.token : null))
      .catch(() => !cancelled && setToken(null));
    return () => {
      cancelled = true;
    };
  }, [purpose, active, attempt]);

  const refresh = useCallback(() => setAttempt((value) => value + 1), []);
  return { token, refresh };
}
