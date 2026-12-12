import { z } from "zod";
import { getProductCardsByIds } from "@/data/catalog";
import { DEFAULT_LOCALE, SUPPORTED_LOCALES } from "@/i18n/config";
import { apiHandler } from "@/lib/api";
import { validateSearchParams } from "@/lib/validation";
import { idSchema } from "@/lib/validation/schemas/common";

const querySchema = z.object({
  ids: z
    .string()
    .trim()
    .max(24 * 65)
    .transform((value) => value.split(",").filter(Boolean))
    .pipe(z.array(idSchema).min(1).max(24)),
  locale: z.enum(SUPPORTED_LOCALES).default(DEFAULT_LOCALE),
});

/** Public product cards by id (published only, order kept) — used for "Recently viewed". */
export const GET = apiHandler(async ({ request }) => {
  const { ids, locale } = validateSearchParams(new URL(request.url).searchParams, querySchema);
  return { products: await getProductCardsByIds(ids, { locale }) };
});
