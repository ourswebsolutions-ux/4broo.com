// AI product-information generator (admin only, server-only).
//
// Input: what the admin knows (name, notes, brand, category hint, optional image).
// Output: suggested listing copy mapped onto the real Product fields — NEVER saved here.
// The admin reviews and edits everything in the product form before saving.
//
// Factual safety:
//  - The schema has no price, stock, SKU or dimensions fields at all.
//  - The prompt forbids inventing specifications, materials, certifications or brand claims;
//    unknown values must be null/empty, and anything not stated by the admin is flagged
//    `needsVerification`.
//  - Output is validated and clamped with Zod; categories must match the real category tree.
import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { ValidationError } from "../errors.js";
import { sanitizeText } from "../security/spam.js";
import { structuredCompletion } from "../services/openrouter.js";

/** Fields the admin can (re)generate individually. */
export const AI_FIELDS = ["title", "shortDescription", "description", "highlights", "features", "specifications", "category", "brand", "tags", "seo", "attributes", "variants", "gender"];

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const DATA_URL = /^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/=]+)$/;
const LOCAL_IMAGE = /^\/images\/[a-z0-9/_-]+\.(?:jpe?g|png|webp)$/i;
const MIME = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp" };

// ─── Request validation ──────────────────────────────────────────────────────

const optionalText = (max) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((value) => value || null);

export const aiRequestSchema = z
  .object({
    name: optionalText(191),
    details: optionalText(4000),
    brand: optionalText(120),
    categoryHint: optionalText(160),
    /** https URL, a site-relative /images/… path, or a base64 data URL (≤ 5 MB). */
    image: z
      .string()
      .trim()
      .max(7_200_000)
      .optional()
      .nullable()
      .transform((value) => value || null),
    /** Regenerate only these fields (default: everything). */
    fields: z.array(z.enum(AI_FIELDS)).max(AI_FIELDS.length).optional().nullable(),
    /** Current form values for context when regenerating single fields. */
    current: z.record(z.string(), z.unknown()).optional().nullable(),
  })
  .refine((input) => input.name || input.details || input.image, { error: "Enter a product name, some details or an image first.", path: ["name"] });

/** Turn the admin's image reference into something the model can read. */
async function resolveImage(image) {
  if (!image) return null;
  const data = image.match(DATA_URL);
  if (data) {
    if ((data[2].length * 3) / 4 > MAX_IMAGE_BYTES) throw new ValidationError("The image is too large (max 5 MB).", { image: ["Use an image under 5 MB."] });
    return image;
  }
  if (LOCAL_IMAGE.test(image) && !image.includes("..")) {
    // Images deployed with the site (e.g. seeded products) are not reachable from the AI provider — send the bytes.
    const file = path.join(process.cwd(), "public", ...image.split("/").filter(Boolean));
    const bytes = await readFile(file).catch(() => null);
    if (!bytes) throw new ValidationError("The image could not be read.", { image: ["Image not found."] });
    if (bytes.length > MAX_IMAGE_BYTES) throw new ValidationError("The image is too large (max 5 MB).", { image: ["Use an image under 5 MB."] });
    return `data:${MIME[path.extname(file).toLowerCase()]};base64,${bytes.toString("base64")}`;
  }
  let url;
  try {
    url = new URL(image);
  } catch {
    throw new ValidationError("Enter a valid image URL.", { image: ["Use an https:// image URL."] });
  }
  if (url.protocol !== "https:") throw new ValidationError("Image URLs must use https.", { image: ["Use an https:// image URL."] });
  return url.toString();
}

// ─── Output schema (JSON Schema for the model + Zod for validation) ──────────

const str = { type: ["string", "null"] };
const strList = { type: "array", items: { type: "string" } };
const verifiableRows = {
  type: "array",
  items: {
    type: "object",
    additionalProperties: false,
    required: ["label", "value", "needsVerification"],
    properties: { label: { type: "string" }, value: { type: "string" }, needsVerification: { type: "boolean" } },
  },
};

const FIELD_SCHEMAS = {
  title: { title: str },
  shortDescription: { shortDescription: str },
  description: { description: str },
  highlights: { highlights: strList },
  features: { features: strList },
  specifications: { specifications: verifiableRows },
  category: { suggestedCategory: str, suggestedSubcategory: str },
  brand: { brand: str },
  tags: { tags: strList },
  seo: { seoTitle: str, seoDescription: str, seoKeywords: strList },
  attributes: { attributes: verifiableRows },
  variants: {
    suggestedSizes: strList,
    suggestedColors: {
      type: "array",
      items: { type: "object", additionalProperties: false, required: ["name", "hex"], properties: { name: { type: "string" }, hex: str } },
    },
  },
  gender: { gender: { type: ["string", "null"], enum: ["MEN", "WOMEN", "KIDS", "UNISEX", null] } },
};

function jsonSchemaFor(fields) {
  const properties = Object.assign({}, ...fields.map((field) => FIELD_SCHEMAS[field]), { verificationNotes: strList });
  return { type: "object", additionalProperties: false, required: Object.keys(properties), properties };
}

/** Clamp to a length without cutting a word in half. */
const clamp = (max) => (value) => {
  const text = sanitizeText(value ?? "");
  if (text.length <= max) return text || null;
  const cut = text.slice(0, max + 1);
  const space = cut.lastIndexOf(" ");
  return (space > max * 0.6 ? cut.slice(0, space) : text.slice(0, max)).replace(/[\s,;:.–-]+$/, "");
};
const textOut = (max) => z.string().nullable().optional().transform(clamp(max));
const listOut = (maxItems, maxLength) =>
  z
    .array(z.string())
    .nullable()
    .optional()
    .transform((list) => [...new Set((list ?? []).map((item) => clamp(maxLength)(item)).filter(Boolean))].slice(0, maxItems));
const rowsOut = z
  .array(z.object({ label: z.string(), value: z.string(), needsVerification: z.boolean().optional() }))
  .nullable()
  .optional()
  .transform((rows) =>
    (rows ?? [])
      .map((row) => ({ label: clamp(60)(row.label), value: clamp(300)(row.value), needsVerification: row.needsVerification !== false }))
      .filter((row) => row.label && row.value)
      .slice(0, 30),
  );

const outputSchema = z.object({
  title: textOut(191),
  shortDescription: textOut(500),
  description: textOut(6000),
  highlights: listOut(8, 200),
  features: listOut(10, 400),
  specifications: rowsOut,
  suggestedCategory: textOut(120),
  suggestedSubcategory: textOut(120),
  brand: textOut(120),
  tags: listOut(15, 40),
  seoTitle: textOut(70),
  seoDescription: textOut(170),
  seoKeywords: listOut(12, 40),
  attributes: rowsOut,
  suggestedSizes: listOut(20, 20),
  suggestedColors: z
    .array(z.object({ name: z.string(), hex: z.string().nullable().optional() }))
    .nullable()
    .optional()
    .transform((colors) =>
      (colors ?? [])
        .map((color) => ({ name: clamp(40)(color.name), hex: /^#[0-9a-f]{6}$/i.test(color.hex ?? "") ? color.hex.toUpperCase() : null }))
        .filter((color) => color.name)
        .slice(0, 12),
    ),
  gender: z
    .string()
    .nullable()
    .optional()
    .transform((value) => (["MEN", "WOMEN", "KIDS", "UNISEX"].includes(value) ? value : null)),
  verificationNotes: listOut(10, 300),
});

// ─── Prompt ──────────────────────────────────────────────────────────────────

const SYSTEM_PROMPT = `You write product listings for 4 BRO, a premium international fashion and lifestyle store.
Write in clear, elegant, international English (no slang, no regional idioms, no emojis, no ALL CAPS, no exclamation marks, no HTML or markdown).

STRICT FACT RULES — these override everything else:
1. Use ONLY facts given by the admin or clearly visible in the image. Never invent specifications, materials, fabric composition, dimensions, weight, capacity, certifications, country of origin, care instructions, warranty, awards or performance claims.
2. Never state or estimate price, discounts, stock, SKU or delivery times. Never claim authenticity or an official brand relationship.
3. Brand: return it only if the admin gave it or it is clearly legible on the product in the image; otherwise null.
4. If a value is unknown, return null or an empty list. Do not guess.
5. specifications/attributes: needsVerification = false ONLY when the admin stated the value explicitly; anything read from the image or inferred must be true.
6. Copy may describe style, look and how the piece can be worn, but must not imply unverified facts.
7. Category / subcategory must be chosen EXACTLY from the store's category list provided, or null if none fits.
8. Put every point the admin should double-check in verificationNotes (short sentences).

Length targets: title ≤ 80 characters (product type + key descriptor, brand first only if known); shortDescription 1–2 sentences ≤ 300 characters; description 2–4 short paragraphs separated by blank lines; highlights 3–6 bullets ≤ 90 characters each; features 3–8 items; seoTitle ≤ 60 characters; seoDescription 120–160 characters; tags and seoKeywords lowercase.`;

function userPrompt({ name, details, brand, categoryHint, categories, fields, current }) {
  const lines = [
    "Create listing content for this product.",
    `Fields to generate: ${fields.join(", ")}. Return every requested key; use null or [] when unknown.`,
    "",
    "ADMIN-PROVIDED INFORMATION (the only trusted facts):",
    `- Product name: ${name ?? "(not given)"}`,
    `- Brand: ${brand ?? "(not given)"}`,
    `- Category hint: ${categoryHint ?? "(not given)"}`,
    `- Details: ${details ?? "(not given)"}`,
  ];
  if (current && Object.keys(current).length) {
    lines.push("", "CURRENT FORM VALUES (context written by the admin; keep consistent with them):");
    for (const [key, value] of Object.entries(current)) {
      const text = Array.isArray(value) ? value.map((item) => (typeof item === "object" ? `${item.label}: ${item.value}` : item)).join("; ") : String(value ?? "");
      if (text.trim()) lines.push(`- ${key}: ${text.slice(0, 1500)}`);
    }
  }
  lines.push("", "STORE CATEGORIES (department > subcategories):", ...categories.map((department) => `- ${department.name}${department.children.length ? ` > ${department.children.map((child) => child.name).join(", ")}` : ""}`));
  return lines.join("\n");
}

// ─── Category matching ───────────────────────────────────────────────────────

// Lower-case, "&" → "and", punctuation → spaces, simple plurals → singular ("Watches" ≈ "watch", "T-Shirts" ≈ "t shirt").
const norm = (value) =>
  String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .map((word) => word.replace(/(ch|sh|ss|x)es$/, "$1").replace(/([^s])s$/, "$1"))
    .join(" ");

/** Map suggested names onto the real tree → { categoryId, departmentName, subcategoryName } (or nulls). */
export function matchCategory(tree, departmentName, subcategoryName) {
  const sub = norm(subcategoryName);
  const dep = norm(departmentName);
  if (sub) {
    for (const department of tree) {
      if (dep && norm(department.name) !== dep) continue;
      const child = department.children.find((item) => norm(item.name) === sub);
      if (child) return { categoryId: child.id, departmentName: department.name, subcategoryName: child.name };
    }
  }
  const department = dep ? tree.find((item) => norm(item.name) === dep) : null;
  return department ? { categoryId: department.id, departmentName: department.name, subcategoryName: null } : { categoryId: null, departmentName: null, subcategoryName: null };
}

// ─── Entry point ─────────────────────────────────────────────────────────────

/**
 * @param {z.infer<typeof aiRequestSchema>} input  validated request
 * @param {Array<{ id: string, name: string, children: Array<{ id: string, name: string }> }>} categories  the real category tree
 */
export async function generateProductContent(input, categories) {
  const fields = input.fields?.length ? [...new Set(input.fields)] : AI_FIELDS;
  const image = await resolveImage(input.image);

  const text = userPrompt({ ...input, categories, fields });
  const content = image
    ? [
        { type: "text", text: `${text}\n\nA product image is attached. Describe only what is clearly visible; flag anything uncertain.` },
        { type: "image_url", image_url: { url: image } },
      ]
    : text;

  const { data, model } = await structuredCompletion({
    schemaName: "product_listing",
    schema: jsonSchemaFor(fields),
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content },
    ],
  });

  const parsed = outputSchema.safeParse(data);
  if (!parsed.success) throw new ValidationError("The AI response did not match the expected format. Please try again.");
  const result = parsed.data;

  const suggestion = {};
  const has = (field) => fields.includes(field);
  if (has("title")) suggestion.name = result.title;
  if (has("shortDescription")) suggestion.shortDescription = result.shortDescription;
  if (has("description")) suggestion.description = result.description;
  if (has("highlights")) suggestion.highlights = result.highlights;
  if (has("features")) suggestion.features = result.features;
  if (has("specifications")) suggestion.specifications = result.specifications;
  if (has("attributes")) suggestion.attributes = result.attributes;
  if (has("brand")) suggestion.brand = input.brand ?? result.brand; // the admin's brand always wins
  if (has("tags")) suggestion.tags = result.tags;
  if (has("seo")) Object.assign(suggestion, { seoTitle: result.seoTitle, seoDescription: result.seoDescription, seoKeywords: result.seoKeywords });
  if (has("gender")) suggestion.gender = result.gender ?? null;
  if (has("variants")) Object.assign(suggestion, { suggestedSizes: result.suggestedSizes, suggestedColors: result.suggestedColors });
  if (has("category")) suggestion.category = matchCategory(categories, result.suggestedCategory, result.suggestedSubcategory);

  return { fields, suggestion, verificationNotes: result.verificationNotes, model, usedImage: Boolean(image) };
}
