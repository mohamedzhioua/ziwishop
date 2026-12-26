import { defineRouting } from 'next-intl/routing'

export const routing = defineRouting({
  locales: ['ar', 'fr', 'en'],
  // For a browser that asks for none of the three (docs/adr/0018-three-languages.md).
  defaultLocale: 'en',
  // The address says the language, and "/" follows the reader's browser: nothing has to be kept in a cookie.
  localeCookie: false,
  // Every page of the shop. A link to an address that is not in this list fails the type check.
  pathnames: { '/': '/', '/products/[address]': '/products/[address]' },
})

export type Language = (typeof routing.locales)[number]

/** What each language calls itself, and which way it is read. */
export const languages: Record<Language, { name: string; dir: 'ltr' | 'rtl' }> = {
  ar: { name: 'العربية', dir: 'rtl' },
  fr: { name: 'Français', dir: 'ltr' },
  en: { name: 'English', dir: 'ltr' },
}
