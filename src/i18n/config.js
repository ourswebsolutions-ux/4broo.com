// Locale configuration (public; safe on server and client).
//
// The store is English only. UI strings live in src/i18n/dictionaries/en.json and
// catalogue text in the base Product / Category fields. To add a language later: add
// it here, add its dictionary (and loader in server.js) and a language menu.

export const LOCALES = {
  en: { code: "en", label: "English", nativeLabel: "English", dir: "ltr", htmlLang: "en", numberingLocale: "en-PK" },
};

export const DEFAULT_LOCALE = "en";
export const SUPPORTED_LOCALES = Object.keys(LOCALES);
/** Languages the store used to have: their old URLs redirect to the English page. */
export const RETIRED_LOCALES = ["ur", "hi"];

export const isSupportedLocale = (code) => SUPPORTED_LOCALES.includes(code);
export const getDirection = (locale) => LOCALES[locale]?.dir ?? "ltr";
