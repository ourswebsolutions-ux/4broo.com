import { generateProductContent, aiRequestSchema } from "@/lib/ai/productGenerator";
import { apiHandler } from "@/lib/api";
import { rateLimit } from "@/lib/security/rate-limit";
import { validateJsonBody } from "@/lib/validation";
import { listCategoryTree } from "@/services/categoryService";

// AI calls are slow and paid: a generous but bounded allowance per admin.
const AI_RATE = { limit: 30, windowMs: 10 * 60 * 1000 };

/**
 * Admin only: generate suggested product content with OpenRouter.
 * Returns suggestions for the form — nothing is saved. Auth (ADMIN role), same-origin
 * check and error envelopes come from apiHandler; the API key stays on the server.
 */
export const POST = apiHandler(
  async ({ request, user }) => {
    rateLimit(`ai-product:${user.id}`, AI_RATE);
    const input = await validateJsonBody(request, aiRequestSchema);
    const tree = await listCategoryTree({ includeHidden: true });
    const categories = tree.map((department) => ({
      id: department.id,
      name: department.name,
      children: department.children.map((child) => ({ id: child.id, name: child.name })),
    }));
    return generateProductContent(input, categories);
  },
  { auth: "admin" },
);
