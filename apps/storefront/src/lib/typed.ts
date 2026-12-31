import { useEffect } from 'react'

import { countries, placeOf, type Country, type Locale } from '@/i18n/routing'

import { readTab, writeTab } from './tab-memory'

/** What somebody types at the checkout, in the order of the page. Each has the name that the API gives it. */
export const FIELDS = ['email', 'phone', 'name', 'addressLine1', 'addressLine2', 'postcode', 'town'] as const
export type Field = (typeof FIELDS)[number]
export type Typed = Partial<Record<Field, string>>

interface Kept {
  typed: Typed
  /** When the last key was. */
  at: number
}

const KEPT = 30 * 60_000
/** Whether half an hour has gone by since then: so long the shop shows what somebody typed. */
export const isOld = (at: number) => Date.now() - at >= KEPT

const keyOf = (country: Country) => `checkout-${country}`

/** The last key in the fields of this page, also where the browser keeps nothing. */
let lastKey = Infinity

/**
 * What was typed lives in the memory of this one tab, and nowhere else until the button is pressed. So it is still there after
 * the bag was changed, the language or the page was loaded again, or a phone has thrown the page away meanwhile. It goes with
 * the order, and half an hour after the last key (`useTypedEnds`).
 */
export function keepTyped(locale: Locale, typed: Typed) {
  lastKey = Date.now()
  writeTab(keyOf(placeOf(locale).country), { typed, at: lastKey } satisfies Kept)
}

export function forgetTyped(locale: Locale) {
  lastKey = Infinity
  writeTab(keyOf(placeOf(locale).country), null)
}

export function readTyped(locale: Locale): Typed {
  forgetOld()
  const kept = readTab<Kept>(keyOf(placeOf(locale).country))
  if (kept) lastKey = kept.at
  return kept?.typed ?? {}
}

function forgetOld() {
  for (const country of Object.keys(countries) as Country[]) {
    const kept = readTab<Kept>(keyOf(country))
    if (kept && isOld(kept.at)) writeTab(keyOf(country), null)
  }
}

/**
 * Forgets what was typed half an hour ago, for whoever comes to this computer next. It looks when the page opens, each minute,
 * and when the page is seen again: while a computer or a tab sleeps, no timer runs. `emptyFields` is for the page that shows it.
 */
export function useTypedEnds(emptyFields?: () => void) {
  useEffect(() => {
    const look = () => {
      forgetOld()
      if (isOld(lastKey)) emptyFields?.()
    }
    look()
    const timer = setInterval(look, 60_000)
    document.addEventListener('visibilitychange', look)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', look)
    }
  }, [emptyFields])
}
