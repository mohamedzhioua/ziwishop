import { Amiri, IBM_Plex_Sans_Arabic, Instrument_Sans, Libre_Caslon_Text } from 'next/font/google'
import { NextIntlClientProvider } from 'next-intl'
import { getLocale, getMessages, getTranslations } from 'next-intl/server'
import type { ReactNode } from 'react'

import { type Language, languages } from '@/i18n/routing'

import { SiteFooter } from './site-footer'
import { SiteHeader } from './site-header'

import '@/app/globals.css'

const libreCaslon = Libre_Caslon_Text({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-libre-caslon',
})

const instrumentSans = Instrument_Sans({
  subsets: ['latin'],
  variable: '--font-instrument-sans',
})

// Only Arabic pages carry these two. No page asks for them in advance: Next would do so on French and English pages too.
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
const typefaces: Record<Language, string> = {
  ar: `${latin} ${amiri.variable} ${plexArabic.variable}`,
  fr: latin,
  en: latin,
}

/** What is around every page: its language and direction, the bar on top, the header and the footer. */
export async function SiteFrame({ children }: { children: ReactNode }) {
  const language = await getLocale()
  const t = await getTranslations()
  const { Unavailable } = await getMessages()

  return (
    <html lang={language} dir={languages[language].dir} className={typefaces[language]}>
      <body className="flex min-h-dvh flex-col">
        {/* For the parts that run in the browser: which language it is, and the texts of the one that needs some, `error.tsx`. */}
        <NextIntlClientProvider messages={{ Unavailable }}>
          <a
            href="#content"
            className="sr-only focus:not-sr-only focus:absolute focus:z-10 focus:bg-accent focus:px-5 focus:py-3 focus:text-on-accent"
          >
            {t('Site.skip')}
          </a>
          <p className="bg-bar px-gutter py-2 text-center text-small">{t('Sample.announcement')}</p>
          <SiteHeader />
          <main id="content" tabIndex={-1} className="grow outline-none">
            {children}
          </main>
          <SiteFooter />
        </NextIntlClientProvider>
      </body>
    </html>
  )
}
