'use client'

import { useLocale } from 'next-intl'
import { useEffect } from 'react'

import { lookAtBag, useBag } from '@/lib/bag'

/**
 * How many pieces are in the bag, behind the word in the header. It comes from the browser, after the page: that one is kept
 * for everybody. Its place is there before it, wide enough for "(30)", so nothing moves.
 */
export function BagNumber() {
  const locale = useLocale()
  const { bag } = useBag()

  useEffect(() => {
    // Also when somebody comes back to this page: another tab, or a page before it, may have changed the bag.
    const onSeen = () => {
      if (document.visibilityState === 'visible') void lookAtBag(locale)
    }
    onSeen()
    document.addEventListener('visibilitychange', onSeen)
    return () => document.removeEventListener('visibilitychange', onSeen)
  }, [locale])

  return <span className="inline-block min-w-[3.2ch] text-end tabular-nums">{bag && `(${bag.pieces})`}</span>
}
