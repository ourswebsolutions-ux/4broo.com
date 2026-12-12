// Shared font definitions for the root layouts (storefront and admin).
// Latin: Manrope (UI) + Cormorant Garamond (display).
// Urdu: Noto Nastaliq Urdu. Hindi: Noto Sans Devanagari.
//
// Self-hosted (src/app/fonts/*.woff2, all SIL Open Font License — Google Fonts' own
// variable-font files for the same subsets next/font/google used). Nothing is fetched
// from fonts.gstatic.com at build or dev time, so a slow or blocked connection can no
// longer fail compilation. Each script font is limited to its own unicode-range, so
// browsers only download it on pages that contain that script (Latin falls back to
// Manrope / Cormorant via the font stacks in globals.css).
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

export const nastaliq = localFont({
  src: [{ path: "./fonts/nastaliq-arabic.woff2", weight: "400 600", style: "normal" }],
  variable: "--font-nastaliq",
  display: "swap",
  preload: false,
  declarations: [{ prop: "unicode-range", value: "U+0600-06FF, U+0750-077F, U+0870-0891, U+0897-08E1, U+08E3-08FF, U+200C-200E, U+2010-2011, U+204F, U+2E41, U+FB50-FDFF, U+FE70-FE74, U+FE76-FEFC" }],
});

export const devanagari = localFont({
  src: [{ path: "./fonts/devanagari.woff2", weight: "400 600", style: "normal" }],
  variable: "--font-devanagari",
  display: "swap",
  preload: false,
  declarations: [{ prop: "unicode-range", value: "U+0900-097F, U+1CD0-1CF4, U+1CF7-1CF9, U+200C-200D, U+20A8, U+20B9, U+20F0, U+25CC, U+A830-A839, U+A8E0-A8FF" }],
});

export const fontVariables = [manrope.variable, cormorant.variable, nastaliq.variable, devanagari.variable].join(" ");
