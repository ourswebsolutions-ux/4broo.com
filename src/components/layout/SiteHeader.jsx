import { Suspense } from "react";
import Link from "@/i18n/Link";
import { departments as fallbackDepartments, highlights } from "@/config/navigation";
import { Icon } from "@/components/ui/Icon";
import { Logo } from "@/components/ui/Logo";
import { SearchOverlay } from "@/components/search/SearchOverlay";
import { getNavigationTree } from "@/data/catalog";
import { getTranslator } from "@/i18n/server";
import { cn } from "@/utils/cn";
import { CurrencyMenu } from "@/components/currency/CurrencyMenu";
import { AccountLink, CartButton, WishlistLink } from "@/components/shop/HeaderShopLinks";
import { LanguageMenu } from "./LanguageMenu";
import { MobileMenu } from "./MobileMenu";

const NAV_LINK =
  "eyebrow relative inline-flex h-12 items-center whitespace-nowrap text-paper/85 transition-colors duration-300 hover:text-paper after:absolute after:inset-x-0 after:bottom-3 after:h-px after:origin-left rtl:after:origin-right after:scale-x-0 after:bg-gold after:transition-transform after:duration-500 after:ease-(--ease-luxe) hover:after:scale-x-100 focus-visible:after:scale-x-100";

// Display (grid/hidden) is set per element to avoid conflicting utilities.
const ICON_LINK = "relative size-11 place-items-center text-paper/85 transition-colors duration-300 hover:text-gold";

/**
 * Shop navigation: departments and subcategories from the database (localised), so a
 * category the admin creates appears without a code change. Falls back to the configured
 * links when the database is unavailable. Shape: [{ label, href, children: [{ label, href }] }].
 */
export async function getShopNavigation(locale, t) {
  const tree = await getNavigationTree(locale);
  if (tree.length) {
    return tree.map((department) => ({
      label: department.name,
      href: `/collections/${department.slug}`,
      children: department.children.map((child) => ({ label: child.name, href: `/collections/${child.slug}` })),
    }));
  }
  return fallbackDepartments.map((item) => ({
    label: t(item.labelKey),
    href: item.href,
    children: (item.children ?? []).map((child) => ({ label: t(child.labelKey), href: child.href })),
  }));
}

/**
 * Storefront header — a Server Component. Row 1: logo, search bar, preferences and the
 * live account / wishlist / bag icons. Row 2 (desktop): category navigation with
 * subcategory dropdowns (pure HTML/CSS). Phones: menu, logo, search and bag.
 * Uses logical (start/end) spacing so it mirrors correctly in Urdu (RTL).
 */
export async function SiteHeader({ contact, locale }) {
  const t = await getTranslator(locale);
  const navigation = await getShopNavigation(locale, t);
  const quickLinks = highlights.map((item) => ({ label: t(item.labelKey), href: item.href, accent: item.accent }));

  return (
    <header data-entrance="header" className="sticky top-0 z-40 border-b border-graphite bg-ink text-paper">
      <div className="container-page grid h-16 grid-cols-[1fr_auto_1fr] items-center gap-3 lg:h-[4.5rem] lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:gap-8">
        {/* Start: menu (mobile) / logo (desktop) */}
        <div className="flex items-center">
          <div className="-ms-2.5 flex items-center lg:hidden">
            <MobileMenu contact={contact} navigation={navigation} quickLinks={quickLinks} />
            <Suspense fallback={null}>
              <LanguageMenu align="start" compact />
            </Suspense>
          </div>
          <div className="hidden lg:block">
            <Logo preload className="h-11" />
          </div>
        </div>

        {/* Centre: logo (mobile) / search bar (desktop) */}
        <div className="flex justify-center">
          <div className="lg:hidden">
            <Logo preload className="h-10" />
          </div>
          <div className="hidden w-full max-w-2xl lg:block">
            <SearchOverlay variant="bar" />
          </div>
        </div>

        {/* End: actions */}
        <div className="-me-2.5 flex items-center justify-end">
          <div className="me-1 hidden items-center lg:flex">
            <Suspense fallback={null}>
              <LanguageMenu />
            </Suspense>
            <CurrencyMenu />
            <span aria-hidden="true" className="ms-1 h-4 w-px bg-graphite" />
          </div>
          <SearchOverlay triggerClassName={cn(ICON_LINK, "grid lg:hidden")} />
          <AccountLink className={cn(ICON_LINK, "hidden lg:grid")} />
          <WishlistLink className={cn(ICON_LINK, "hidden sm:grid")} />
          <CartButton className={cn(ICON_LINK, "grid")} />
        </div>
      </div>

      {/* Desktop category navigation */}
      <nav aria-label={t("nav.shop")} className="hidden border-t border-graphite lg:block">
        <ul className="container-page flex items-center gap-6 xl:gap-9">
          {navigation.map((item) => (
            <li key={item.href} className="group/nav relative">
              <Link href={item.href} className={NAV_LINK}>
                {item.label}
                {item.children.length ? <Icon name="chevronDown" className="ms-1.5 size-3.5 opacity-60" /> : null}
              </Link>
              {item.children.length ? (
                <div
                  className={cn(
                    "invisible absolute start-0 top-full z-10 translate-y-1 opacity-0 transition-[opacity,translate,visibility] duration-300 ease-(--ease-luxe)",
                    "group-hover/nav:visible group-hover/nav:translate-y-0 group-hover/nav:opacity-100 group-focus-within/nav:visible group-focus-within/nav:translate-y-0 group-focus-within/nav:opacity-100",
                  )}
                >
                  <ul className="min-w-56 border border-graphite bg-ink px-6 py-5">
                    {item.children.map((child) => (
                      <li key={child.href}>
                        <Link href={child.href} className="block py-2.5 text-sm text-paper/80 transition-colors hover:text-gold">
                          {child.label}
                        </Link>
                      </li>
                    ))}
                    <li className="mt-3 border-t border-graphite pt-3">
                      <Link href={item.href} className="eyebrow block py-2 text-gold hover:text-gold-light">
                        {t("nav.allOf", { name: item.label })}
                      </Link>
                    </li>
                  </ul>
                </div>
              ) : null}
            </li>
          ))}
          <li aria-hidden="true" className="h-4 w-px bg-graphite" />
          {quickLinks.map((item) => (
            <li key={item.href}>
              <Link href={item.href} className={cn(NAV_LINK, item.accent && "text-gold hover:text-gold-light")}>
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
