// OpenRouter chat-completions client (server-only). https://openrouter.ai/docs
//
//   POST https://openrouter.ai/api/v1/chat/completions
//   Authorization: Bearer <OPENROUTER_API_KEY>
//   HTTP-Referer / X-Title: optional app attribution
//
// Structured output: response_format { type: "json_schema", json_schema: { name, strict, schema } }
// with provider.require_parameters = true, so the request is only routed to endpoints
// that support it. The answer is a JSON string in choices[0].message.content.
// Errors: non-2xx with { error: { code, message, metadata } } — and a 200 can still carry
// an `error` object (or choices[0].error), so the body is always checked.
// The API key is read from the environment and never logged or returned.
import "server-only";
import { siteConfig } from "../../config/site.js";
import { getOpenRouterEnv } from "../env.js";
import { AppError, ExternalServiceError, RateLimitError } from "../errors.js";
import { logger } from "../logger.js";

const ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";
const RETRYABLE = new Set([502, 503, 524, 529]);

/** Admin-facing explanations for upstream failures (no provider internals). */
const STATUS_MESSAGES = {
  400: "The AI request was rejected. The selected model may not support structured output or images — try another OPENROUTER_MODEL.",
  401: "The OpenRouter API key is invalid or disabled. Check OPENROUTER_API_KEY.",
  402: "The OpenRouter account has insufficient credits. Add credits and try again.",
  403: "OpenRouter refused this request (permissions, guardrail or moderation).",
  404: "The configured OpenRouter model was not found. Check OPENROUTER_MODEL.",
  408: "The AI model took too long to respond. Please try again.",
  413: "The image is too large for the AI model. Use a smaller image.",
  502: "The AI model is temporarily unavailable. Please try again shortly.",
  503: "No AI provider is available for this model right now. Try again or choose another model.",
};

class AiServiceError extends AppError {
  constructor(message, status = 502) {
    super(message, { status, code: "AI_SERVICE_ERROR" });
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Request a structured (JSON-schema) completion.
 * @param {{ messages: object[], schemaName: string, schema: object, temperature?: number, maxTokens?: number }} options
 * @returns {Promise<{ data: object, model: string, finishReason: string | null }>}
 */
export async function structuredCompletion({ messages, schemaName, schema, temperature = 0.3, maxTokens = 2500 }) {
  let config;
  try {
    config = getOpenRouterEnv();
  } catch {
    // Admin-only endpoint: naming the variables (never their values) helps whoever deploys it.
    throw new AiServiceError("AI generation is not configured. Set OPENROUTER_API_KEY and OPENROUTER_MODEL in the server environment and restart.", 503);
  }
  const { OPENROUTER_API_KEY, OPENROUTER_MODEL, OPENROUTER_TIMEOUT_MS } = config;
  const body = {
    model: OPENROUTER_MODEL,
    messages,
    temperature,
    max_tokens: maxTokens,
    response_format: { type: "json_schema", json_schema: { name: schemaName, strict: true, schema } },
    provider: { require_parameters: true },
  };

  for (let attempt = 1; attempt <= 2; attempt += 1) {
    let response;
    try {
      response = await fetch(ENDPOINT, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${OPENROUTER_API_KEY}`,
          "Content-Type": "application/json",
          "HTTP-Referer": siteConfig.url,
          "X-Title": `${siteConfig.name} admin`,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(OPENROUTER_TIMEOUT_MS),
        cache: "no-store",
      });
    } catch (error) {
      if (error?.name === "TimeoutError" || error?.name === "AbortError") throw new AiServiceError(STATUS_MESSAGES[408], 504);
      throw new ExternalServiceError("openrouter", `Network error: ${error?.message ?? error}`, { cause: error });
    }

    const payload = await response.json().catch(() => null);
    const upstreamError = payload?.error ?? payload?.choices?.[0]?.error;

    if (!response.ok || upstreamError) {
      const status = response.ok ? Number(upstreamError?.code) || 502 : response.status;
      logger.warn("OpenRouter request failed", { status, attempt, message: String(upstreamError?.message ?? "").slice(0, 300), type: upstreamError?.metadata?.error_type });

      if (status === 429) {
        const retryAfter = Number.parseInt(response.headers.get("retry-after") ?? "", 10);
        throw new RateLimitError("The AI service is rate-limiting requests. Please wait a moment and try again.", Number.isFinite(retryAfter) ? retryAfter : 30);
      }
      if (RETRYABLE.has(status) && attempt === 1) {
        await sleep(1200);
        continue;
      }
      throw new AiServiceError(STATUS_MESSAGES[status] ?? "The AI service could not complete the request. Please try again.", status >= 500 ? 502 : 422);
    }

    const choice = payload?.choices?.[0];
    const content = choice?.message?.content;
    if (choice?.finish_reason === "length") throw new AiServiceError("The AI response was cut off. Try again with a shorter description.", 502);
    if (typeof content !== "string" || !content.trim()) throw new AiServiceError("The AI model returned an empty response. Please try again.", 502);

    try {
      // Some endpoints wrap JSON in a code fence despite structured output — tolerate that only.
      const json = content.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
      return { data: JSON.parse(json), model: payload.model ?? OPENROUTER_MODEL, finishReason: choice?.finish_reason ?? null };
    } catch {
      throw new AiServiceError("The AI model returned invalid data. Please try again or choose a model with structured-output support.", 502);
    }
  }
  throw new AiServiceError("The AI service is temporarily unavailable. Please try again shortly.", 502);
}
