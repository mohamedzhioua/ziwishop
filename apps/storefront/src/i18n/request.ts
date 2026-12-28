import { hasLocale } from 'next-intl'
import { getRequestConfig } from 'next-intl/server'
import { headers } from 'next/headers'
import * as rootParams from 'next/root-params'

import type en from '../../messages/en.json'
import { placeOf, routing, type Locale } from './routing'

/** Gives every page the texts of its language, which is the second word of the address. */
export default getRequestConfig(async ({ locale }) => {
  // The not-found page has no part for it. There `proxy.ts` hands over what it read from the address.
  const asked = locale ?? (await rootParams.locale()) ?? (await headers()).get('x-next-intl-locale')
  const known = hasLocale(routing.locales, asked) ? asked : routing.defaultLocale

  return { locale: known, messages: (await import(`../../messages/${placeOf(known).language}.json`)).default }
})

// A country, a language or a text that does not exist fails the type check.
declare module 'next-intl' {
  interface AppConfig {
    Locale: Locale
    Messages: typeof en
  }
}
