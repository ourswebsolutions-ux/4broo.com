"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { saveProductAction } from "@/actions/admin/products";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { useToast } from "@/components/ui/Toast";
import { formatMoney, fromMinor, toMinor } from "@/lib/currency/money";
import { Section, SelectField, StatusBadge, TextArea, TextField, Toggle } from "../ui";
import { AiAssistant } from "./AiAssistant";
import { ImageManager } from "./ImageManager";
import { SpecsEditor } from "./SpecsEditor";
import { addCombinations, emptyVariant, VariantsEditor } from "./VariantsEditor";

const GENDERS = [
  { value: "MEN", label: "Men" },
  { value: "WOMEN", label: "Women" },
  { value: "KIDS", label: "Kids" },
  { value: "UNISEX", label: "Unisex" },
];
// Archived is not offered here: archiving/restoring are separate, confirmed actions.
const STATUSES = [
  { value: "DRAFT", label: "Draft — hidden from the store" },
  { value: "PUBLISHED", label: "Published — visible in the store" },
];
const FLAGS = [
  { key: "featured", label: "Featured", description: "Highlighted in curated sections." },
  { key: "newArrival", label: "New arrival", description: "Shown in New Arrivals." },
  { key: "bestSeller", label: "Best seller", description: "Shown in Best Sellers." },
  { key: "onSale", label: "On sale", description: "Uses the sale price; requires a sale price." },
];

const slugify = (value) =>
  value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 191);

const isMoney = (value) => /^\d{1,10}(\.\d{1,2})?$/.test(String(value ?? "").trim());

// List fields are edited as text (one per line / comma separated) and converted on save.
const lines = (text) => [...new Set(String(text ?? "").split("\n").map((line) => line.replace(/^[\s•*-]+/, "").trim()).filter(Boolean))];
const commaList = (text) => [...new Set(String(text ?? "").split(",").map((item) => item.trim()).filter(Boolean))];
const TEXT_ONLY = ["id", "images", "hasOrders", "rating", "highlightsText", "featuresText", "tagsText"];

/** Product (from toAdminProductForm) → form state. */
function toFormState(product) {
  if (!product) return EMPTY;
  const { highlights = [], features = [], tags = [], ...rest } = product;
  return { ...EMPTY, ...rest, highlightsText: highlights.join("\n"), featuresText: features.join("\n"), tagsText: tags.join(", ") };
}

const EMPTY = {
  name: "",
  slug: "",
  sku: "",
  shortDescription: "",
  description: "",
  material: "",
  gender: "UNISEX",
  status: "DRAFT",
  categoryId: "",
  price: "",
  salePrice: "",
  featured: false,
  newArrival: false,
  bestSeller: false,
  onSale: false,
  seoTitle: "",
  seoDescription: "",
  seoKeywords: "",
  brand: "",
  highlightsText: "",
  featuresText: "",
  specifications: [],
  tagsText: "",
  variants: [emptyVariant()],
  images: [],
};

/**
 * Create / edit product. All validation is repeated server-side; server field
 * errors are mapped back onto the matching inputs.
 * @param {{ product?: object, categories: Array<{ id: string, name: string, children: Array<{ id: string, name: string }> }> }} props
 */
export function ProductForm({ product, categories }) {
  const router = useRouter();
  const toast = useToast();
  const imagesRef = useRef(null);
  const isNew = !product;
  const [form, setForm] = useState(() => toFormState(product));
  const [slugTouched, setSlugTouched] = useState(Boolean(product));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [discount, setDiscount] = useState("");
  const [saving, startSaving] = useTransition();
  const submitting = useRef(false); // synchronous double-submit guard

  // Resolve department/subcategory from the stored categoryId.
  const department =
    categories.find((item) => item.id === form.categoryId) ?? categories.find((item) => item.children.some((child) => child.id === form.categoryId));
  const subcategoryId = department && department.id !== form.categoryId ? form.categoryId : "";

  const set = (changes) => setForm((current) => ({ ...current, ...changes }));
  const fieldError = (name) => errors[name];

  /**
   * Write AI suggestions into the form; returns the previous values of every changed
   * field so the assistant can undo. `raw` = already form-shaped (used by undo).
   */
  const applyAiChanges = (suggestion, { raw = false } = {}) => {
    let changes = suggestion;
    if (!raw) {
      changes = {};
      const text = (key, value) => {
        if (typeof value === "string" && value) changes[key] = value;
      };
      text("name", suggestion.name);
      text("shortDescription", suggestion.shortDescription);
      text("description", suggestion.description);
      text("brand", suggestion.brand);
      text("seoTitle", suggestion.seoTitle);
      text("seoDescription", suggestion.seoDescription);
      if (suggestion.seoKeywords?.length) changes.seoKeywords = suggestion.seoKeywords.join(", ").slice(0, 255);
      if (suggestion.highlights?.length) changes.highlightsText = suggestion.highlights.join("\n");
      if (suggestion.features?.length) changes.featuresText = suggestion.features.join("\n");
      if (suggestion.tags?.length) changes.tagsText = suggestion.tags.join(", ");
      if (suggestion.gender) changes.gender = suggestion.gender;
      if (suggestion.category?.categoryId) changes.categoryId = suggestion.category.categoryId;
      const rows = [...(suggestion.specifications ?? []), ...(suggestion.attributes ?? [])];
      if (rows.length) {
        // Keep the admin's confirmed rows; replace earlier unverified AI rows; no duplicate labels.
        const kept = form.specifications.filter((row) => !row.needsVerification && row.label && row.value);
        const labels = new Set(kept.map((row) => row.label.toLowerCase()));
        changes.specifications = [...kept, ...rows.filter((row) => !labels.has(row.label.toLowerCase()) && labels.add(row.label.toLowerCase()))];
      }
      if (changes.name && !slugTouched) changes.slug = slugify(changes.name);
    }
    const previous = Object.fromEntries(Object.keys(changes).map((key) => [key, form[key]]));
    set(changes);
    return previous;
  };

  const categoryName = (() => {
    const sub = department?.children.find((child) => child.id === form.categoryId);
    return department ? [department.name, sub?.name].filter(Boolean).join(" > ") : null;
  })();

  const applyDiscount = () => {
    const percent = Number(discount);
    if (!isMoney(form.price) || !(percent > 0 && percent < 100)) return;
    // Exact integer maths in paisa, rounded to whole rupees.
    const discounted = (toMinor(form.price) * BigInt(Math.round((100 - percent) * 100))) / 10000n;
    const wholeRupees = ((discounted + 50n) / 100n) * 100n;
    set({ salePrice: fromMinor(wholeRupees), onSale: true });
  };

  const submit = (event) => {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setErrors({});
    setFormError(null);

    const payload = {
      ...Object.fromEntries(Object.entries(form).filter(([field]) => !TEXT_ONLY.includes(field))),
      highlights: lines(form.highlightsText),
      features: lines(form.featuresText),
      tags: commaList(form.tagsText).map((tag) => tag.toLowerCase().slice(0, 40)),
      seoKeywords: commaList(form.seoKeywords).join(", ").slice(0, 255),
      specifications: form.specifications.map(({ label, value }) => ({ label: label.trim(), value: value.trim() })).filter((row) => row.label && row.value),
      sku: form.sku.trim() || null,
      salePrice: form.salePrice === "" ? null : form.salePrice,
      variants: form.variants.map((variant) => ({
        ...(variant.id && { id: variant.id }),
        sku: variant.sku,
        size: variant.size,
        color: variant.color,
        colorHex: variant.colorHex,
        priceOverride: variant.priceOverride === "" ? null : variant.priceOverride,
        stock: variant.stock === "" ? 0 : Number(variant.stock),
      })),
    };

    startSaving(async () => {
      let result;
      try {
        result = await saveProductAction(product?.id ?? null, payload);
      } catch {
        result = { ok: false, message: "The product could not be saved. Check your connection and try again." };
      } finally {
        submitting.current = false;
      }
      if (!result.ok) {
        setErrors(result.fieldErrors ?? {});
        setFormError(result.message);
        toast.error(result.message);
        document.querySelector("[aria-invalid='true']")?.focus();
        return;
      }
      if (isNew) {
        if (imagesRef.current?.hasPending()) await imagesRef.current.uploadPending(result.data.id);
        toast.success("Product created.");
        router.replace(`/admin/products/${result.data.id}`);
      } else {
        toast.success("Product saved.");
        router.refresh();
      }
    });
  };

  const pricePreview = isMoney(form.price) ? formatMoney(form.price, "PKR") : null;

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-6 pb-28">
      {formError && !Object.keys(errors).length ? <Alert tone="error">{formError}</Alert> : null}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex min-w-0 flex-col gap-6">
          <AiAssistant
            form={form}
            categoryName={categoryName}
            existingImages={(form.images ?? []).map((image) => ({ url: image.url }))}
            applyChanges={applyAiChanges}
            onSuggestVariants={(sizes, colors) => {
              set({ variants: addCombinations(form.variants, sizes, colors, form.sku || form.slug) });
              toast.success("Variant rows added with stock 0 — set real stock before publishing.");
              document.getElementById("variants")?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
          />

          <Section id="basic" title="Basic information">
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField
                id="name"
                label="Product name"
                required
                maxLength={191}
                value={form.name}
                error={fieldError("name")}
                onChange={(event) => set({ name: event.target.value, ...(!slugTouched && { slug: slugify(event.target.value) }) })}
                className="sm:col-span-2"
              />
              <TextField
                id="slug"
                label="Slug"
                required
                maxLength={191}
                value={form.slug}
                error={fieldError("slug")}
                hint={`URL: /products/${form.slug || "…"}`}
                onChange={(event) => {
                  setSlugTouched(true);
                  set({ slug: slugify(event.target.value) });
                }}
              />
              <TextField id="sku" label="Product SKU (style code)" maxLength={64} value={form.sku} error={fieldError("sku")} hint="Optional. Variants have their own SKUs." onChange={(event) => set({ sku: event.target.value.toUpperCase() })} />
              <SelectField id="gender" label="Gender" value={form.gender} error={fieldError("gender")} onChange={(event) => set({ gender: event.target.value })}>
                {GENDERS.map((gender) => (
                  <option key={gender.value} value={gender.value}>
                    {gender.label}
                  </option>
                ))}
              </SelectField>
              <TextField id="brand" label="Brand" maxLength={120} value={form.brand} error={fieldError("brand")} hint="Optional. Shown on the product and used by the brand filter." onChange={(event) => set({ brand: event.target.value })} />
              <TextField id="material" label="Material / fabric" maxLength={191} value={form.material} error={fieldError("material")} placeholder="e.g. 100% cotton" onChange={(event) => set({ material: event.target.value })} />
              <TextArea id="shortDescription" label="Short description" maxLength={500} showCount rows={2} value={form.shortDescription} error={fieldError("shortDescription")} hint="Shown on the product page under the name." onChange={(event) => set({ shortDescription: event.target.value })} className="sm:col-span-2" />
              <TextArea id="description" label="Description" rows={7} value={form.description} error={fieldError("description")} onChange={(event) => set({ description: event.target.value })} className="sm:col-span-2" />
            </div>
          </Section>

          <Section id="highlights" title="Highlights & features" description="One per line. Shown on the product page; leave empty to hide.">
            <div className="grid gap-5 sm:grid-cols-2">
              <TextArea id="highlightsText" label="Highlights (short bullets)" rows={5} value={form.highlightsText} error={fieldError("highlights")} hint="Up to 12, e.g. “Relaxed oversized fit”." onChange={(event) => set({ highlightsText: event.target.value })} />
              <TextArea id="featuresText" label="Key features" rows={5} value={form.featuresText} error={fieldError("features")} hint="Up to 15 — only what you can confirm." onChange={(event) => set({ featuresText: event.target.value })} />
            </div>
          </Section>

          <Section id="specifications" title="Specifications" description="Label → value rows shown as a table on the product page.">
            <SpecsEditor rows={form.specifications} onChange={(specifications) => set({ specifications })} error={fieldError("specifications")} />
          </Section>

          <Section id="pricing" title="Pricing" description="All prices are in PKR. USD is calculated automatically for display.">
            <div className="grid gap-5 sm:grid-cols-3">
              <TextField id="price" label="Original price (PKR)" required inputMode="decimal" value={form.price} error={fieldError("price")} hint={pricePreview ?? "e.g. 12500"} onChange={(event) => set({ price: event.target.value.trim() })} />
              <TextField
                id="salePrice"
                label="Sale price (PKR)"
                inputMode="decimal"
                value={form.salePrice}
                error={fieldError("salePrice")}
                hint={isMoney(form.salePrice) ? formatMoney(form.salePrice, "PKR") : "Optional — must be lower than the original."}
                onChange={(event) => set({ salePrice: event.target.value.trim(), ...(event.target.value.trim() === "" && { onSale: false }) })}
              />
              <div className="flex flex-col gap-1.5">
                <label htmlFor="discount" className="text-[0.8125rem] font-medium">
                  Discount helper (%)
                </label>
                <div className="flex gap-2">
                  <input id="discount" inputMode="decimal" value={discount} onChange={(event) => setDiscount(event.target.value)} placeholder="20" className="h-11 w-full min-w-0 border border-line bg-paper px-3.5 outline-none focus:border-ink" />
                  <Button variant="secondary" size="sm" className="h-11" onClick={applyDiscount} disabled={!isMoney(form.price) || !(Number(discount) > 0 && Number(discount) < 100)}>
                    Apply
                  </Button>
                </div>
                <p className="text-xs text-mute">Sets the sale price, rounded to whole rupees.</p>
              </div>
            </div>
          </Section>

          <Section id="variants" title="Variants" description="Size and colour are optional (e.g. perfumes, watches). Each variant needs a unique SKU.">
            <VariantsEditor variants={form.variants} onChange={(variants) => set({ variants })} errors={errors} baseSku={form.sku || form.slug} />
          </Section>

          <Section id="images" title="Images" description="Upload as many images as needed: front, back, side, details, on model…">
            <ImageManager ref={imagesRef} productId={product?.id ?? null} productName={form.name} initialImages={form.images} />
          </Section>

          <Section id="seo" title="SEO" description="Optional. When empty, the product name and short description are used.">
            <div className="grid gap-5">
              <TextField id="seoTitle" label="SEO title" maxLength={70} showCount value={form.seoTitle} error={fieldError("seoTitle")} placeholder={form.name} onChange={(event) => set({ seoTitle: event.target.value })} />
              <TextArea id="seoDescription" label="SEO description" maxLength={170} showCount rows={3} value={form.seoDescription} error={fieldError("seoDescription")} placeholder={form.shortDescription} onChange={(event) => set({ seoDescription: event.target.value })} />
              <TextField id="seoKeywords" label="SEO keywords" maxLength={255} value={form.seoKeywords} error={fieldError("seoKeywords")} hint="Comma separated." onChange={(event) => set({ seoKeywords: event.target.value })} />
              <TextField id="tagsText" label="Tags" value={form.tagsText} error={fieldError("tags")} hint="Comma separated, for internal merchandising and search." onChange={(event) => set({ tagsText: event.target.value })} />
            </div>
          </Section>
        </div>

        <aside className="flex min-w-0 flex-col gap-6">
          <Section id="publishing" title="Publishing">
            {form.status === "ARCHIVED" ? (
              <p className="text-sm leading-relaxed text-subtle">
                Archived — hidden from the store and kept for records. Edits are saved without publishing; use “Restore product” at the top of the page to make it live again.
              </p>
            ) : (
              <SelectField id="status" label="Status" value={form.status} error={fieldError("status")} onChange={(event) => set({ status: event.target.value })}>
                {STATUSES.map((status) => (
                  <option key={status.value} value={status.value}>
                    {status.label}
                  </option>
                ))}
              </SelectField>
            )}
            {product?.hasOrders ? <p className="mt-3 text-xs text-mute">This product appears in orders, so it can be archived but not deleted.</p> : null}
          </Section>

          <Section id="category" title="Category">
            <div className="flex flex-col gap-5">
              <SelectField
                id="department"
                label="Category"
                required
                value={department?.id ?? ""}
                error={fieldError("categoryId")}
                onChange={(event) => set({ categoryId: event.target.value })}
              >
                <option value="" disabled>
                  Choose a category
                </option>
                {categories.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                    {item.status === "HIDDEN" ? " (hidden)" : ""}
                  </option>
                ))}
              </SelectField>
              <SelectField
                id="subcategory"
                label="Subcategory"
                value={subcategoryId}
                disabled={!department?.children.length}
                hint={department && !department.children.length ? "This category has no subcategories." : "Optional."}
                onChange={(event) => set({ categoryId: event.target.value || department.id })}
              >
                <option value="">None</option>
                {department?.children.map((child) => (
                  <option key={child.id} value={child.id}>
                    {child.name}
                    {child.status === "HIDDEN" ? " (hidden)" : ""}
                  </option>
                ))}
              </SelectField>
            </div>
          </Section>

          <Section id="flags" title="Product flags">
            <div className="-my-3 divide-y divide-line">
              {FLAGS.map((flag) => (
                <Toggle
                  key={flag.key}
                  id={`flag-${flag.key}`}
                  label={flag.label}
                  description={flag.description}
                  checked={form[flag.key]}
                  disabled={flag.key === "onSale" && !isMoney(form.salePrice)}
                  onChange={(checked) => set({ [flag.key]: checked })}
                />
              ))}
            </div>
            {fieldError("onSale") ? <p className="mt-2 text-xs text-danger">{fieldError("onSale")}</p> : null}
          </Section>
        </aside>
      </div>

      {/* Sticky save bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper/95 backdrop-blur-sm lg:start-64">
        <div className="flex items-center justify-between gap-4 px-4 py-3 sm:px-8 lg:px-14">
          <div className="flex min-w-0 items-center gap-3 text-sm">
            <StatusBadge status={form.status} />
            <span className="truncate text-mute">{form.name || "Untitled product"}</span>
          </div>
          <div className="flex items-center gap-3">
            {saving ? <Spinner label="Saving" className="text-mute" /> : null}
            <Button type="submit" disabled={saving}>
              {isNew ? "Create product" : "Save changes"}
            </Button>
          </div>
        </div>
      </div>
    </form>
  );
}
