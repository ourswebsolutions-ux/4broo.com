import Link from "next/link";
import { SmartImage } from "@/components/media/SmartImage";
import { Icon } from "@/components/ui/Icon";

/**
 * One "Add" card per category; each opens the quick form with that category chosen.
 * @param {{ departments: Array<{ id: string, name: string, slug: string, image: string | null }> }} props
 */
export function AddProductCards({ departments }) {
  if (!departments.length) return null;
  return (
    <section aria-labelledby="add-product" className="flex flex-col gap-3">
      <h2 id="add-product" className="eyebrow text-mute">
        Add a product
      </h2>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {departments.map((department) => (
          <li key={department.id}>
            <Link href={`/admin/products/new?category=${department.slug}`} className="group flex h-full items-center gap-3 border border-line bg-paper p-2.5 transition-colors hover:border-ink">
              <span className="relative size-14 shrink-0 overflow-hidden bg-bone">
                {department.image ? <SmartImage src={department.image} alt="" fill sizes="56px" className="object-cover" /> : <Icon name="image" className="absolute inset-0 m-auto size-5 text-mute" />}
              </span>
              <span className="min-w-0 flex-1 text-sm font-medium leading-snug">{department.name}</span>
              <Icon name="plus" className="hidden size-4 shrink-0 text-mute transition-colors group-hover:text-ink sm:block" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
