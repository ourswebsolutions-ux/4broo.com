"use client";

import { useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Spinner } from "@/components/ui/Spinner";
import { cn } from "@/utils/cn";

const MAX_SIDE = 1280;

/** Individually regenerable groups (keys match the server's AI_FIELDS). */
const REGENERATE = [
  { field: "title", label: "Title" },
  { field: "shortDescription", label: "Short description" },
  { field: "description", label: "Description" },
  { field: "highlights", label: "Highlights" },
  { field: "features", label: "Key features" },
  { field: "specifications", label: "Specifications" },
  { field: "attributes", label: "Attributes" },
  { field: "seo", label: "SEO" },
  { field: "tags", label: "Tags" },
  { field: "category", label: "Category" },
  { field: "brand", label: "Brand" },
];

/** Downscale a picked file to a JPEG data URL (keeps requests small; EXIF is dropped). */
async function fileToDataUrl(file) {
  if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) throw new Error("Use a JPG, PNG, WebP or GIF image.");
  if (file.size > 15 * 1024 * 1024) throw new Error("The image is larger than 15 MB.");
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  return canvas.toDataURL("image/jpeg", 0.85);
}

/**
 * "Generate with AI" for the product form. Sends what the admin knows (name, notes,
 * brand, category, optional image) to the server, which calls OpenRouter — the API key
 * never reaches the browser. Suggestions are written into the form (undoable) and are
 * only saved when the admin saves the product; status stays as chosen (Draft by default).
 *
 * @param {{ form: object, categoryName: string | null, existingImages: Array<{ url: string }>, applyChanges: (changes: object) => object, onSuggestVariants: (sizes: string[], colors: object[]) => void }} props
 */
export function AiAssistant({ form, categoryName, existingImages, applyChanges, onSuggestVariants }) {
  const [details, setDetails] = useState("");
  const [imageMode, setImageMode] = useState(existingImages.length ? "existing" : "none");
  const [imageUrl, setImageUrl] = useState("");
  const [file, setFile] = useState(null); // { name, dataUrl }
  const [busy, setBusy] = useState(null); // null | "all" | field
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null); // { notes, model, usedImage, variants }
  const [undo, setUndo] = useState(null);

  const image = imageMode === "existing" ? (existingImages[0]?.url ?? null) : imageMode === "url" ? imageUrl.trim() || null : imageMode === "file" ? (file?.dataUrl ?? null) : null;
  const canGenerate = Boolean(form.name.trim() || details.trim() || image);

  const pickFile = async (event) => {
    const picked = event.target.files?.[0];
    event.target.value = "";
    if (!picked) return;
    setError(null);
    try {
      setFile({ name: picked.name, dataUrl: await fileToDataUrl(picked) });
    } catch (problem) {
      setError(problem.message || "The image could not be read.");
    }
  };

  /** Form values the model may use as context (what the admin has written so far). */
  const context = () => ({
    name: form.name,
    brand: form.brand,
    shortDescription: form.shortDescription,
    description: form.description,
    highlights: form.highlightsText,
    material: form.material,
    specifications: form.specifications.filter((row) => !row.needsVerification),
  });

  const generate = async (fields = null) => {
    if (busy) return;
    setBusy(fields ? fields[0] : "all");
    setError(null);
    let payload;
    try {
      const response = await fetch("/api/admin/ai/product", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          name: form.name || null,
          details: details || null,
          brand: form.brand || null,
          categoryHint: categoryName,
          image,
          fields,
          current: fields ? context() : null,
        }),
      });
      payload = await response.json().catch(() => null);
      if (!payload?.ok) {
        const fieldMessage = payload?.error?.fieldErrors && Object.values(payload.error.fieldErrors).flat()[0];
        throw new Error(fieldMessage || payload?.error?.message || "The AI request failed. Please try again.");
      }
    } catch (problem) {
      setError(problem.message || "The AI request failed. Check your connection and try again.");
      setBusy(null);
      return;
    }

    const { suggestion, verificationNotes, model, usedImage } = payload.data;
    const previous = applyChanges(suggestion);
    setUndo(previous);
    setResult((current) => ({
      notes: verificationNotes,
      model,
      usedImage,
      variants: suggestion.suggestedSizes || suggestion.suggestedColors ? { sizes: suggestion.suggestedSizes ?? [], colors: suggestion.suggestedColors ?? [] } : (current?.variants ?? null),
      category: suggestion.category ?? current?.category ?? null,
      scope: fields ? REGENERATE.find((item) => item.field === fields[0])?.label : null,
    }));
    setBusy(null);
  };

  const revert = () => {
    if (!undo) return;
    applyChanges(undo, { raw: true });
    setUndo(null);
  };

  const radio = (value, label) => (
    <label className="flex min-h-10 cursor-pointer items-center gap-2 text-sm">
      <input type="radio" name="ai-image" value={value} checked={imageMode === value} onChange={() => setImageMode(value)} className="accent-ink" />
      {label}
    </label>
  );

  return (
    <section aria-labelledby="ai-title" className="border border-ink/80 bg-paper">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line bg-ink px-5 py-4 text-paper sm:px-7">
        <div className="flex flex-col gap-1">
          <h2 id="ai-title" className="eyebrow flex items-center gap-2 text-gold">
            <Icon name="star" className="size-4" filled />
            AI product assistant
          </h2>
          <p className="text-xs text-mist">Drafts the listing from what you provide. Nothing is saved or published until you click Save — review every field.</p>
        </div>
      </header>

      <div className="flex flex-col gap-5 px-5 py-6 sm:px-7">
        <div className="grid gap-5 lg:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-[0.8125rem] font-medium">
            Basic details for the AI
            <textarea
              rows={5}
              maxLength={4000}
              value={details}
              onChange={(event) => setDetails(event.target.value)}
              placeholder={"What you know for sure, e.g.\nOversized hoodie, 380 gsm brushed fleece, 80% cotton 20% polyester, kangaroo pocket, sizes S–XL, black and grey."}
              className="resize-y border border-line bg-paper p-3 text-sm font-normal outline-none focus:border-ink"
            />
            <span className="text-xs font-normal text-mute">Uses the product name, brand and category from the form too. Facts you give here are the only facts the AI may state.</span>
          </label>

          <fieldset className="flex flex-col gap-1">
            <legend className="mb-1.5 text-[0.8125rem] font-medium">Product image (optional)</legend>
            {radio("none", "No image")}
            {existingImages.length ? radio("existing", "Use the product’s first image") : null}
            {radio("file", "Upload an image")}
            {imageMode === "file" ? (
              <div className="flex flex-wrap items-center gap-3 ps-6">
                <label className="eyebrow inline-flex h-10 cursor-pointer items-center border border-ink px-4 !text-[0.6875rem] hover:bg-ink hover:text-paper">
                  Choose file
                  <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={pickFile} className="sr-only" />
                </label>
                <span className="truncate text-xs text-mute">{file?.name ?? "JPG, PNG, WebP or GIF"}</span>
              </div>
            ) : null}
            {radio("url", "Image URL")}
            {imageMode === "url" ? (
              <input
                type="url"
                inputMode="url"
                value={imageUrl}
                onChange={(event) => setImageUrl(event.target.value)}
                placeholder="https://…"
                aria-label="Image URL"
                className="ms-6 h-10 border border-line bg-paper px-3 text-sm outline-none focus:border-ink"
              />
            ) : null}
            <p className="mt-1 text-xs text-mute">The image is sent to the AI model only to describe what is visible. It is not uploaded to your gallery.</p>
          </fieldset>
        </div>

        {error ? <Alert tone="error">{error}</Alert> : null}

        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={() => generate()} disabled={!canGenerate || Boolean(busy)} aria-busy={busy === "all" || undefined}>
            {busy === "all" ? <Spinner /> : <Icon name="star" className="size-4" filled />}
            {result ? "Generate again" : "Generate with AI"}
          </Button>
          {undo ? (
            <Button variant="secondary" size="sm" onClick={revert} disabled={Boolean(busy)}>
              Undo last AI change
            </Button>
          ) : null}
          {!canGenerate ? <span className="text-xs text-mute">Enter a product name, some details or an image first.</span> : null}
          {busy === "all" ? <span className="text-xs text-mute">Writing the listing — this can take up to a minute…</span> : null}
        </div>

        {result ? (
          <div className="flex flex-col gap-4 border-t border-line pt-5">
            <Alert tone="success">
              {result.scope ? `${result.scope} regenerated` : "Suggestions applied to the form below"}
              {result.usedImage ? " (image included)" : ""}. Edit anything, then save. Model: <span className="font-mono text-xs">{result.model}</span>
            </Alert>

            {result.notes?.length ? (
              <div className="border border-gold/40 bg-gold/10 px-4 py-3 text-sm">
                <p className="mb-1.5 font-medium text-gold-deep">Check before saving</p>
                <ul className="flex list-disc flex-col gap-1 ps-5 text-subtle">
                  {result.notes.map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            {result.category && !result.category.categoryId ? <p className="text-xs text-mute">No matching category was found — choose one in the Category panel.</p> : null}

            {result.variants && (result.variants.sizes.length || result.variants.colors.length) ? (
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <span className="text-subtle">
                  Suggested options: {[result.variants.sizes.join(", "), result.variants.colors.map((color) => color.name).join(", ")].filter(Boolean).join(" · ")}
                </span>
                <Button variant="secondary" size="sm" onClick={() => onSuggestVariants(result.variants.sizes, result.variants.colors)}>
                  Add as variants (stock 0)
                </Button>
              </div>
            ) : null}

            <div className="flex flex-col gap-2">
              <p className="text-xs font-medium text-subtle">Regenerate one part</p>
              <div className="flex flex-wrap gap-2">
                {REGENERATE.map((item) => (
                  <button
                    key={item.field}
                    type="button"
                    onClick={() => generate([item.field])}
                    disabled={Boolean(busy)}
                    className={cn("inline-flex h-9 items-center gap-1.5 border border-line px-3 text-xs transition-colors hover:border-ink disabled:opacity-50", busy === item.field && "border-ink")}
                  >
                    {busy === item.field ? <Spinner /> : null}
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
