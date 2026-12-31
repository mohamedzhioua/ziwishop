import { placeOf, type Locale } from '@/i18n/routing'

/** What somebody types at the checkout, in the order of the page. Each has the name that the API gives it. */
export const FIELDS = ['email', 'phone', 'name', 'addressLine1', 'addressLine2', 'postcode', 'town'] as const
export type Field = (typeof FIELDS)[number]
export type Typed = Partial<Record<Field, string>>

/** So long after the last key what was typed is still given back. */
const KEPT = 30 * 60_000

const keyOf = (locale: Locale) => `checkout-${placeOf(locale).country}`

/**
 * What was typed lives in the memory of this one tab, and nowhere else until the button is pressed. So it is still there after
 * the bag was changed, the language or the page was loaded again, or a phone has thrown the page away meanwhile. On a computer
 * that others use too it goes with the order, with the tab, and after half an hour.
 */
export function keepTyped(locale: Locale, typed: Typed) {
  try {
    sessionStorage.setItem(keyOf(locale), JSON.stringify({ typed, at: Date.now() }))
  } catch {
    // This browser keeps nothing. Then what was typed lives as long as the page.
  }
}

export function forgetTyped(locale: Locale) {
  try {
    sessionStorage.removeItem(keyOf(locale))
  } catch {
    // Nothing was kept.
  }
}

export function readTyped(locale: Locale): Typed {
  try {
    const { typed, at } = JSON.parse(sessionStorage.getItem(keyOf(locale)) ?? '{}') as { typed?: Typed; at?: number }
    if (typed && at && Date.now() - at < KEPT) return typed
  } catch {
    // Nothing was kept, or nothing that can be read.
  }
  forgetTyped(locale)
  return {}
}
