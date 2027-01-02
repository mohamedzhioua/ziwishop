import { useEffect } from 'react'

import type { Here } from '@/i18n/here'
import { placeOf } from '@/i18n/routing'

import { namesInTab, readTab, writeTab } from './tab-memory'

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

const START = 'checkout-'
const keyOf = ({ shop, locale }: Here) => `${START}${shop}-${placeOf(locale).country}`

/** The last key in the fields of this page, also where the browser keeps nothing. */
let lastKey = Infinity

/**
 * What was typed lives in the memory of this one tab, and nowhere else until the button is pressed. So it is still there after
 * the bag was changed, the language or the page was loaded again, or a phone has thrown the page away meanwhile. It goes with
 * the order, and half an hour after the last key (`useTypedEnds`).
 */
export function keepTyped(here: Here, typed: Typed) {
  lastKey = Date.now()
  writeTab(keyOf(here), { typed, at: lastKey } satisfies Kept)
}

export function forgetTyped(here: Here) {
  lastKey = Infinity
  writeTab(keyOf(here), null)
}

export function readTyped(here: Here): Typed {
  forgetOld()
  const kept = readTab<Kept>(keyOf(here))
  if (kept) lastKey = kept.at
  return kept?.typed ?? {}
}

/** In every shop and country: somebody can have typed in one and gone on in another. */
function forgetOld() {
  for (const key of namesInTab(START)) {
    const kept = readTab<Kept>(key)
    if (kept && isOld(kept.at)) writeTab(key, null)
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
