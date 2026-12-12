// Rules behind the quick "Add product" form (pure, no React): which options belong to
// a category, and how the few fields the admin fills in become a full product payload.
import { discountedPrice } from "../../../lib/currency/pricing.js";
import { slugify } from "../../../utils/slugify.js";

const range = (from, to) => Array.from({ length: to - from + 1 }, (_, index) => String(from + index));

/** EU shoe sizes by who the shoe is for. */
const SHOE_SIZES = { MEN: range(39, 46), WOMEN: range(35, 42), KIDS: range(22, 36), UNISEX: range(36, 46) };
const CLOTHING_SIZES = {
  men: ["S", "M", "L", "XL", "XXL"],
  women: ["XS", "S", "M", "L", "XL"],
  kids: ["3-4Y", "5-6Y", "7-8Y", "9-10Y", "11-12Y"],
};
const SIZES_BY_SUBCATEGORY = { "men-trousers": ["28", "30", "32", "34", "36", "38"] };
const DEPARTMENT_GENDER = { men: "MEN", women: "WOMEN", kids: "KIDS" };

/**
 * What to ask for in a department. `sizes` empty = the product has no sizes (bags, perfumes…).
 * @param {{ departmentSlug?: string, subcategorySlug?: string, shoeGender?: string }} selection
 */
export function categoryOptions({ departmentSlug, subcategorySlug, shoeGender = "UNISEX" }) {
  const isShoes = departmentSlug === "shoes";
  return {
    isShoes,
    gender: isShoes ? shoeGender : (DEPARTMENT_GENDER[departmentSlug] ?? "UNISEX"),
    typeLabel: isShoes ? "Shoe type" : "Type",
    sizeLabel: isShoes ? "Shoe sizes (EU)" : "Sizes",
    sizes: isShoes ? SHOE_SIZES[shoeGender] : (SIZES_BY_SUBCATEGORY[subcategorySlug] ?? CLOTHING_SIZES[departmentSlug] ?? []),
  };
}

const isMoney = (value) => /^\d{1,10}(\.\d{1,2})?$/.test(value);
const isWhole = (value) => /^\d{1,6}$/.test(value);

/** Field → message for everything missing or wrong ({} = ready). Drafts only need a name, category and price. */
export function quickErrors(form, { sizes, publish, imageCount }) {
  const errors = {};
  if (!form.name.trim()) errors.name = "Enter the product name.";
  if (!form.categoryId) errors.categoryId = "Choose a category.";
  if (!isMoney(form.price) || (publish && Number(form.price) <= 0)) errors.price = "Enter the price, e.g. 8990.";
  if (form.discount && !(isWhole(form.discount) && Number(form.discount) >= 1 && Number(form.discount) <= 95)) errors.discount = "Enter 1 to 95, or leave empty.";
  if (form.stock && !isWhole(form.stock)) errors.stock = "Enter a whole number.";
  if (publish) {
    if (!imageCount) errors.images = "Add at least one photo.";
    if (sizes.length && !form.sizes.length) errors.sizes = "Choose at least one size.";
    if (!errors.stock && !(Number(form.stock) > 0)) errors.stock = "Enter how many you have.";
  }
  return errors;
}

/**
 * Payload for saveProductAction. Always a DRAFT: it is published after its photos upload.
 * `token` keeps generated SKUs (and, when `uniqueSlug`, the URL) unique.
 */
export function buildQuickPayload(form, { gender, token, uniqueSlug = false }) {
  const base = slugify(form.name, 120) || "product";
  const skuBase = `${slugify(form.name, 30) || "product"}-${token}`;
  const salePrice = form.discount ? discountedPrice(form.price, Number(form.discount)) : null;
  const sizes = form.sizes.length ? form.sizes : [null];
  return {
    name: form.name.trim(),
    slug: uniqueSlug || base === "product" ? `${base}-${token}`.toLowerCase() : base,
    sku: null,
    categoryId: form.categoryId,
    gender,
    status: "DRAFT",
    price: form.price,
    salePrice,
    onSale: salePrice !== null,
    newArrival: true,
    variants: sizes.map((size) => ({ sku: (size ? `${skuBase}-${size}` : skuBase).toUpperCase(), size, stock: Number(form.stock || 0) })),
  };
}
