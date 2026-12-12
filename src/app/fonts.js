// Shared font definitions for the root layouts (storefront and admin).
// Latin: Manrope (UI) + Cormorant Garamond (display).
//
// Self-hosted (src/app/fonts/*.woff2, all SIL Open Font License — Google Fonts' own
// variable-font files for the same subsets next/font/google used). Nothing is fetched
// from fonts.gstatic.com at build or dev time, so a slow or blocked connection can no
// longer fail compilation.
import localFont from "next/font/local";

// next/font requires literal option values, so the unicode ranges are written inline.

export const manrope = localFont({
  src: [{ path: "./fonts/manrope-latin.woff2", weight: "200 800", style: "normal" }],
  variable: "--font-manrope",
  display: "swap",
  declarations: [{ prop: "unicode-range", value: "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD" }],
});

export const cormorant = localFont({
  src: [
    { path: "./fonts/cormorant-latin.woff2", weight: "300 500", style: "normal" },
    { path: "./fonts/cormorant-latin-italic.woff2", weight: "300 500", style: "italic" },
  ],
  variable: "--font-cormorant",
  display: "swap",
  adjustFontFallback: "Times New Roman",
  declarations: [{ prop: "unicode-range", value: "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD" }],
});

export const fontVariables = [manrope.variable, cormorant.variable].join(" ");
