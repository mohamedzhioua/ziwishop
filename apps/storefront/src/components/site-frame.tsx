import { NextIntlClientProvider } from 'next-intl'
import { getLocale, getMessages, getTranslations } from 'next-intl/server'
import type { ReactNode } from 'react'

import { languages, placeOf } from '@/i18n/routing'

import { SiteFooter } from './site-footer'
import { SiteHeader } from './site-header'
import { typefaces } from './typefaces'

import '@/app/globals.css'

/** What is around every page of a country: its language and direction, the bar on top, the header and the footer. */
export async function SiteFrame({ children }: { children: ReactNode }) {
  const locale = await getLocale()
  const { language } = placeOf(locale)
  const t = await getTranslations()
  const { Unavailable } = await getMessages()

  return (
    <html lang={locale} dir={languages[language].dir} className={typefaces[language]}>
      <body className="flex min-h-dvh flex-col">
        {/* For the parts that run in the browser: country and language, and the texts of the one that needs some, `error.tsx`. */}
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
