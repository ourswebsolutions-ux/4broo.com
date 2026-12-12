import { QuickProductForm } from "@/components/admin/products/QuickProductForm";
import { Button } from "@/components/ui/Button";
import { toCategoryOptions } from "@/data/admin";
import { requireAdmin } from "@/lib/auth/guards";
import { listCategoryTree } from "@/services/categoryService";

export const metadata = { title: "Add product" };

/** Quick add. `?category=<slug>` (from the "Add a product" cards) preselects a category. */
export default async function NewProductPage({ searchParams }) {
  await requireAdmin();
  const { category } = await searchParams;
  const categories = toCategoryOptions(await listCategoryTree());
  const selected = categories.find((item) => item.slug === category);

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <Button href="/admin/products" variant="link" className="self-start">
          ← All products
        </Button>
        <h1 className="font-display text-display-sm font-light">{selected ? `Add ${selected.name.toLowerCase()}` : "Add product"}</h1>
      </header>
      <QuickProductForm key={selected?.id ?? "any"} categories={categories} initialCategoryId={selected?.id} />
    </div>
  );
}
