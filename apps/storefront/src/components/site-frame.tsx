import { NextIntlClientProvider } from 'next-intl'
import { getLocale, getMessages, getTranslations } from 'next-intl/server'
import type { ReactNode } from 'react'

import { ShopProvider } from '@/i18n/here'
import { languages, placeOf } from '@/i18n/routing'
import { getShop } from '@/i18n/shop'
import { readFrame } from '@/lib/api'

import { SiteFooter } from './site-footer'
import { SiteHeader } from './site-header'
import { textsOf } from './texts-of'
import { TypedEnds } from './typed-ends'
import { typefaces } from './typefaces'

import '@/app/globals.css'

/** What is around every page of a country: its language and direction, the bar on top, the header and the footer. */
export async function SiteFrame({ children }: { children: ReactNode }) {
  const shop = await getShop()
  const locale = await getLocale()
  const { language } = placeOf(locale)
  const t = await getTranslations('Site')
  const { Unavailable } = await getMessages()
  // Without the API every page keeps its frame, "not found" and "does not open now" too: only the bar and the menu are left
  // out. No page catches an error like this (docs/adr/0030).
  const frame = await readFrame(locale).catch((error: unknown) => {
    console.error(`A page of ${shop}, ${locale} was made without its menu and its bar.`, error)
    return null
  })

  return (
    <html lang={locale} dir={languages[language].dir} className={typefaces[language]}>
      <body className="flex min-h-dvh flex-col">
        {/* For the parts that run in the browser: shop, country and language, and the texts that `error.tsx` needs. */}
        <NextIntlClientProvider messages={{ Unavailable }}>
          <ShopProvider shop={shop}>
            <a
              href="#content"
              className="sr-only focus:not-sr-only focus:absolute focus:z-10 focus:bg-accent focus:px-5 focus:py-3 focus:text-on-accent"
            >
              {t('skip')}
            </a>
            {frame?.bar && (
              <p className="bg-bar px-gutter py-2 text-center text-small wrap-anywhere">
                {textsOf(frame)('/bar', frame.bar)}
              </p>
            )}
            <SiteHeader frame={frame} />
            <main id="content" tabIndex={-1} className="grow outline-none">
              {children}
            </main>
            <SiteFooter shop={shop} />
            <TypedEnds />
          </ShopProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  )
}
