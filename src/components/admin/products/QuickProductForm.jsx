"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { saveProductAction, setProductStatusAction } from "@/actions/admin/products";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Spinner } from "@/components/ui/Spinner";
import { useToast } from "@/components/ui/Toast";
import { formatMoney } from "@/lib/currency/money";
import { discountedPrice } from "@/lib/currency/pricing";
import { cn } from "@/utils/cn";
import { SelectField, TextField } from "../ui";
import { buildQuickPayload, categoryOptions, quickErrors } from "./quickProduct";
import { ACCEPTED_TYPES, useImageUploads } from "./useImageUploads";

const SHOE_GENDERS = [
  { value: "MEN", label: "Men" },
  { value: "WOMEN", label: "Women" },
  { value: "KIDS", label: "Kids" },
  { value: "UNISEX", label: "Unisex" },
];
const emptyForm = (categoryId = "") => ({ name: "", price: "", discount: "", categoryId, shoeGender: "UNISEX", sizes: [], stock: "" });
const uploadUrl = (id) => `/api/admin/products/${id}/images`;
const newToken = () => crypto.randomUUID().slice(0, 6);

function Chip({ selected, children, ...props }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn("h-11 min-w-12 border px-3 text-sm tabular-nums transition-colors", selected ? "border-ink bg-ink text-paper" : "border-line bg-paper hover:border-ink")}
      {...props}
    >
      {children}
    </button>
  );
}

/**
 * Quick "Add product" card: photo, name, price, discount and category, plus only the
 * options that belong to the chosen category (shoe type / who for / EU sizes for shoes,
 * letter or age sizes for clothing, nothing extra for accessories). Saved as a draft,
 * photos uploaded, then published, so a product is never live without its photo.
 *
 * @param {{ categories: Array<{ id: string, name: string, slug: string, children: Array<{ id: string, name: string, slug: string }> }>, initialCategoryId?: string }} props
 */
export function QuickProductForm({ categories, initialCategoryId = "" }) {
  const router = useRouter();
  const toast = useToast();
  const [form, setForm] = useState(() => emptyForm(initialCategoryId));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [added, setAdded] = useState(null);
  const [saving, startSaving] = useTransition();
  const submitting = useRef(false); // synchronous double-submit guard
  const uploads = useImageUploads({ uploadUrl });

  const department = categories.find((item) => item.id === form.categoryId || item.children.some((child) => child.id === form.categoryId));
  const subcategory = department?.children.find((child) => child.id === form.categoryId);
  const options = categoryOptions({ departmentSlug: department?.slug, subcategorySlug: subcategory?.slug, shoeGender: form.shoeGender });

  const set = (changes) => {
    setForm((current) => ({ ...current, ...changes }));
    setErrors((current) => Object.fromEntries(Object.entries(current).filter(([field]) => !(field in changes))));
  };
  const toggleSize = (size) => set({ sizes: options.sizes.filter((item) => (item === size ? !form.sizes.includes(size) : form.sizes.includes(item))) });

  const photos = uploads.items;
  const usablePhotos = photos.filter((item) => item.status !== "error");
  const finalPrice = !quickErrors(form, { sizes: [], publish: false }).price && Number(form.price) > 0 ? form.price : null;
  const salePrice = finalPrice && /^\d{1,2}$/.test(form.discount) && Number(form.discount) > 0 ? discountedPrice(finalPrice, Number(form.discount)) : null;

  const addPhotos = (files) => {
    if (!files?.length) return;
    uploads.add(files);
    setErrors(({ images: _images, ...rest }) => rest);
  };

  const save = (publish) => {
    if (submitting.current) return;
    const problems = quickErrors(form, { sizes: options.sizes, publish, imageCount: usablePhotos.length });
    setErrors(problems);
    setFormError(null);
    setAdded(null);
    if (Object.keys(problems).length) return;
    submitting.current = true;

    startSaving(async () => {
      let created = null;
      try {
        const token = newToken();
        let result = await saveProductAction(null, buildQuickPayload(form, { gender: options.gender, token }));
        // Another product already has this name: same name, unique URL.
        if (!result.ok && result.fieldErrors?.slug) result = await saveProductAction(null, buildQuickPayload(form, { gender: options.gender, token, uniqueSlug: true }));
        if (!result.ok) {
          const fields = Object.fromEntries(Object.entries(result.fieldErrors ?? {}).map(([field, messages]) => [field === "salePrice" ? "discount" : field, messages]));
          setErrors(fields);
          setFormError(result.message);
          return;
        }
        created = result.data;

        const { failed } = await uploads.start(created.id, { inOrder: true });
        if (failed) {
          toast.error("Saved as a draft: a photo did not upload. Add it here, then publish.");
          router.push(`/admin/products/${created.id}`);
          return;
        }
        if (publish) {
          const published = await setProductStatusAction(created.id, "PUBLISHED");
          if (!published.ok) {
            toast.error(`Saved as a draft: ${published.message}`);
            router.push(`/admin/products/${created.id}`);
            return;
          }
        }
        setAdded({ ...created, name: form.name.trim(), published: publish });
        // Ready for the next product in the same category.
        setForm({ ...emptyForm(form.categoryId), shoeGender: form.shoeGender });
        window.scrollTo({ top: 0 });
      } catch {
        if (created) {
          toast.error("Saved as a draft, but something went wrong after that. Check it here.");
          router.push(`/admin/products/${created.id}`);
        } else {
          setFormError("The product could not be saved. Check your connection and try again.");
        }
      } finally {
        submitting.current = false;
      }
    });
  };

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        save(true);
      }}
      className="flex w-full max-w-3xl flex-col gap-5"
    >
      {added ? (
        <Alert tone="success">
          <strong className="font-medium">{added.name}</strong> {added.published ? "is live in the store." : "was saved as a draft."}{" "}
          <Link href={`/admin/products/${added.id}`} className="underline underline-offset-4">
            Edit
          </Link>
          {added.published ? (
            <>
              {" · "}
              <a href={`/products/${added.slug}`} target="_blank" rel="noreferrer" className="underline underline-offset-4">
                View in store
              </a>
            </>
          ) : null}
        </Alert>
      ) : null}
      {formError ? <Alert tone="error">{formError}</Alert> : null}

      <fieldset disabled={saving} className="grid min-w-0 gap-6 border border-line bg-paper p-5 sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-8 sm:p-7">
        {/* Photos */}
        <div className="flex min-w-0 flex-col gap-2">
          <label
            className={cn(
              "relative flex aspect-[4/5] cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden border border-dashed text-center transition-colors focus-within:border-ink max-sm:mx-auto max-sm:w-full max-sm:max-w-60",
              errors.images ? "border-danger" : "border-line hover:border-ink",
            )}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              if (!saving) addPhotos(event.dataTransfer.files);
            }}
          >
            {usablePhotos[0] ? (
              // eslint-disable-next-line @next/next/no-img-element -- local object-URL preview
              <img src={usablePhotos[0].previewUrl} alt="Main photo preview" className="absolute inset-0 size-full object-cover" />
            ) : (
              <>
                <Icon name="upload" className="size-6 text-gold-deep" />
                <span className="text-sm font-medium">
                  Add photo <span className="text-danger">*</span>
                </span>
                <span className="px-3 text-xs text-mute">The first photo is the main one</span>
              </>
            )}
            <input
              type="file"
              multiple
              accept={ACCEPTED_TYPES.join(",")}
              aria-label="Product photos"
              className="sr-only"
              onChange={(event) => {
                addPhotos(event.target.files);
                event.target.value = "";
              }}
            />
          </label>
          {photos.length ? (
            <ul className="flex flex-wrap gap-2">
              {photos.map((item) => (
                <li key={item.key} className="flex flex-col gap-1">
                  <span className={cn("relative block size-14 overflow-hidden border", item.status === "error" ? "border-danger" : "border-line")}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- local object-URL preview */}
                    <img src={item.previewUrl} alt={item.name} className="size-full object-cover" />
                    <button type="button" onClick={() => uploads.remove(item.key)} aria-label={`Remove ${item.name}`} className="absolute end-0 top-0 grid size-6 place-items-center bg-ink text-paper">
                      <Icon name="close" className="size-3" />
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          {photos.filter((item) => item.error).map((item) => (
            <p key={item.key} className="text-xs text-danger">
              {item.name}: {item.error}
            </p>
          ))}
          {errors.images ? <p className="text-xs text-danger">{errors.images}</p> : null}
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <TextField id="name" label="Product name" required maxLength={191} value={form.name} error={errors.name} onChange={(event) => set({ name: event.target.value })} />

          <div className="grid grid-cols-2 gap-4">
            <TextField id="price" label="Price (Rs)" required inputMode="decimal" placeholder="8990" value={form.price} error={errors.price} onChange={(event) => set({ price: event.target.value.trim() })} />
            <TextField id="discount" label="Discount (%)" inputMode="numeric" placeholder="None" maxLength={2} value={form.discount} error={errors.discount} onChange={(event) => set({ discount: event.target.value.trim() })} />
          </div>
          {finalPrice ? (
            <p className="-mt-2 flex items-baseline gap-2 text-sm">
              <span className="text-mute">Customer pays</span>
              <span className="font-medium tabular-nums">{formatMoney(salePrice ?? finalPrice, "PKR")}</span>
              {salePrice ? <s className="tabular-nums text-mute">{formatMoney(finalPrice, "PKR")}</s> : null}
            </p>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField id="department" label="Category" required value={department?.id ?? ""} error={errors.categoryId} onChange={(event) => set({ categoryId: event.target.value, sizes: [] })}>
              <option value="" disabled>
                Choose
              </option>
              {categories.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </SelectField>
            {department?.children.length ? (
              <SelectField id="subcategory" label={options.typeLabel} value={subcategory?.id ?? ""} onChange={(event) => set({ categoryId: event.target.value || department.id, sizes: [] })}>
                <option value="">All {department.name.toLowerCase()}</option>
                {department.children.map((child) => (
                  <option key={child.id} value={child.id}>
                    {child.name}
                  </option>
                ))}
              </SelectField>
            ) : null}
          </div>

          {options.isShoes ? (
            <div role="group" aria-labelledby="shoe-for" className="flex flex-col gap-2">
              <span id="shoe-for" className="text-[0.8125rem] font-medium">
                Shoes for
              </span>
              <div className="flex flex-wrap gap-2">
                {SHOE_GENDERS.map((item) => (
                  <Chip key={item.value} selected={form.shoeGender === item.value} onClick={() => set({ shoeGender: item.value, sizes: [] })}>
                    {item.label}
                  </Chip>
                ))}
              </div>
            </div>
          ) : null}

          {options.sizes.length ? (
            <div role="group" aria-labelledby="sizes-label" className="flex flex-col gap-2">
              <span id="sizes-label" className="text-[0.8125rem] font-medium">
                {options.sizeLabel} <span className="text-danger">*</span>
              </span>
              <div className="flex flex-wrap gap-2">
                {options.sizes.map((size) => (
                  <Chip key={size} selected={form.sizes.includes(size)} onClick={() => toggleSize(size)}>
                    {size}
                  </Chip>
                ))}
              </div>
              {errors.sizes ? <p className="text-xs text-danger">{errors.sizes}</p> : null}
            </div>
          ) : null}

          {department ? (
            <TextField
              id="stock"
              label={options.sizes.length ? "Stock in each size" : "Stock"}
              required
              inputMode="numeric"
              maxLength={6}
              value={form.stock}
              error={errors.stock}
              hint={form.sizes.length && Number(form.stock) > 0 ? `${form.sizes.length * Number(form.stock)} in total. Different amounts per size can be set later under Edit.` : undefined}
              onChange={(event) => set({ stock: event.target.value.trim() })}
              className="sm:max-w-60"
            />
          ) : null}
        </div>
      </fieldset>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={saving}>
          {saving ? <Spinner /> : null}
          {saving ? "Saving" : "Add to store"}
        </Button>
        <Button variant="secondary" disabled={saving} onClick={() => save(false)}>
          Save as draft
        </Button>
        <Button href="/admin/products/new/full" variant="link" className="sm:ms-auto">
          All fields
        </Button>
      </div>
    </form>
  );
}
