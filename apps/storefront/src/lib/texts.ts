import { getTranslations } from 'next-intl/server'

import { languages, type Language } from '@/i18n/routing'

/** One text in all three languages, for a page that belongs to no country. The texts are the same in every country. */
export const inEachLanguage = (key: 'Site.description' | 'Start.title' | 'NotFound.heading') =>
  Promise.all(
    (Object.keys(languages) as Language[]).map(async (language) => {
      const t = await getTranslations({ locale: `${language}-GB` })
      return { language, text: t(key) }
    }),
  )
