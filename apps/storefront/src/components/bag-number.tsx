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
    const look = () => void lookAtBag(locale)
    // Also when somebody comes back to this page: another tab, or a page before it, may have changed the bag. A tab that is
    // opened again says both at once, and a window that stood beside another one only the second.
    let seen = -Infinity
    const onSeen = ({ timeStamp }: Event) => {
      if (document.visibilityState !== 'visible' || timeStamp - seen < 100) return
      seen = timeStamp
      look()
    }
    look()
    document.addEventListener('visibilitychange', onSeen)
    window.addEventListener('focus', onSeen)
    window.addEventListener('online', look)
    return () => {
      document.removeEventListener('visibilitychange', onSeen)
      window.removeEventListener('focus', onSeen)
      window.removeEventListener('online', look)
    }
  }, [locale])

  return <span className="inline-block min-w-[3.2ch] text-end tabular-nums">{bag && `(${bag.pieces})`}</span>
}
