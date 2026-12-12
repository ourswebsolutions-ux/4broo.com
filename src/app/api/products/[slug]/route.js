import { z } from "zod";
import { getProductDetail } from "@/data/catalog";
import { DEFAULT_LOCALE, SUPPORTED_LOCALES } from "@/i18n/config";
import { apiHandler } from "@/lib/api";
import { NotFoundError } from "@/lib/errors";
import { validateSearchParams } from "@/lib/validation";
import { slugSchema } from "@/lib/validation/schemas/common";

const querySchema = z.object({ locale: z.enum(SUPPORTED_LOCALES).default(DEFAULT_LOCALE) });

/** Public product detail (published products only) for Quick View — same shape as the product page. */
export const GET = apiHandler(async ({ request, params }) => {
  const slug = slugSchema.safeParse(params.slug);
  if (!slug.success) throw new NotFoundError("Product not found.");
  const { locale } = validateSearchParams(new URL(request.url).searchParams, querySchema);
  const product = await getProductDetail(slug.data, { locale });
  if (!product) throw new NotFoundError("Product not found.");
  return product;
});
