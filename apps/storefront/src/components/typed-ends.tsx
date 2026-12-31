'use client'

import { useTypedEnds } from '@/lib/typed'

/** On every page of a country: what somebody typed at the checkout does not wait there for them to come back. */
export function TypedEnds() {
  useTypedEnds()
  return null
}
