import { Amiri, IBM_Plex_Sans_Arabic, Instrument_Sans, Libre_Caslon_Text } from 'next/font/google'

import type { Language } from '@/i18n/routing'

const libreCaslon = Libre_Caslon_Text({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-libre-caslon',
})

const instrumentSans = Instrument_Sans({
  subsets: ['latin'],
  variable: '--font-instrument-sans',
})

// Only Arabic pages and Arabic words on "/" carry these two. No page asks for them in advance: Next would do so on French
// and English pages too.
const amiri = Amiri({
  weight: '400',
  subsets: ['arabic'],
  preload: false,
  variable: '--font-amiri',
})

const plexArabic = IBM_Plex_Sans_Arabic({
  weight: ['400', '500', '600'],
  subsets: ['arabic'],
  preload: false,
  variable: '--font-plex-arabic',
})

const latin = `${libreCaslon.variable} ${instrumentSans.variable}`

/** The classes that give a page, or a part of it, the typefaces of its language. */
export const typefaces: Record<Language, string> = {
  ar: `${latin} ${amiri.variable} ${plexArabic.variable}`,
  fr: latin,
  en: latin,
}
