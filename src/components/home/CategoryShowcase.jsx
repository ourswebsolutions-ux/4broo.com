import { ImagePlaceholder, SmartImage } from "@/components/media/SmartImage";
import Link from "@/i18n/Link";

/**
 * Every shoppable category from the database (departments, then subcategories), each
 * with its image, name and live product count. Swipeable row on phones, grid from
 * tablet up. Categories without published products are not listed (no dead ends).
 *
 * @param {{ id: string, title: string, countLabel: (count: number) => string, categories: Array<{ id: string, name: string, slug: string, count: number, image: string | null, parent: { name: string } | null }> }} props
 */
export function CategoryShowcase({ id, title, categories, countLabel }) {
  if (!categories.length) return null;
  return (
    <section aria-labelledby={id} className="container-page pt-10 sm:pt-14">
      <h2 id={id} className="headline mb-6 text-[1.625rem] leading-tight sm:mb-8 sm:text-[2rem]">
        {title}
      </h2>
      <ul className="scrollbar-none -mx-[clamp(1rem,4vw,3.5rem)] flex snap-x snap-mandatory scroll-px-[clamp(1rem,4vw,3.5rem)] gap-3 overflow-x-auto px-[clamp(1rem,4vw,3.5rem)] pb-2 sm:mx-0 sm:grid sm:grid-cols-4 sm:gap-4 sm:overflow-visible sm:px-0 lg:grid-cols-6">
        {categories.map((category, index) => (
          <li key={category.id} className="w-[38%] shrink-0 snap-start sm:w-auto">
            <Link href={`/collections/${category.slug}`} className="group flex flex-col gap-3">
              <span className="relative block aspect-square overflow-hidden bg-bone">
                {category.image ? (
                  <SmartImage
                    src={category.image}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 15vw, (min-width: 640px) 23vw, 38vw"
                    preload={index < 3}
                    className="object-cover transition-[scale] duration-700 ease-(--ease-luxe) group-hover:scale-[1.06]"
                  />
                ) : (
                  <ImagePlaceholder className="absolute inset-0" />
                )}
                <span aria-hidden="true" className="absolute inset-0 bg-ink/0 transition-colors duration-500 group-hover:bg-ink/10" />
              </span>
              <span className="flex flex-col gap-0.5">
                <span className="text-[0.9375rem] font-medium leading-snug underline-offset-4 group-hover:underline">{category.name}</span>
                <span className="text-xs text-mute">
                  {category.parent ? `${category.parent.name} · ` : ""}
                  {countLabel(category.count)}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
