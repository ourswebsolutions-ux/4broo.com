import { siteConfig } from "@/config/site";

// Private / per-customer areas.
const PRIVATE = ["/account", "/cart", "/checkout", "/wishlist", "/login", "/register", "/forgot-password", "/reset-password", "/search"];

export default function robots() {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/api", ...PRIVATE],
      },
    ],
    sitemap: `${siteConfig.url}/sitemap.xml`,
    host: siteConfig.url,
  };
}
