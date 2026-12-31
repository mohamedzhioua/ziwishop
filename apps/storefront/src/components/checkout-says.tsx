'use client'

import { useFormatter, useLocale, useTranslations } from 'next-intl'

import { Link } from '@/i18n/navigation'
import type { Shut } from '@/lib/checkout'

/** What is another one than the buyer has seen. */
export type Changed = 'changedPieces' | 'changedDelivery' | 'changedReturns'

export type Says = Shut | { is: 'changed'; what: Changed[] } | { is: 'lost' } | { is: 'unsure' }

/** The clock of the buyer, without its seconds. All three languages show the digits 0 to 9. */
export function useClock() {
  const format = useFormatter()
  const isFrench = useLocale().startsWith('fr')
  return (moment: string | number) =>
    format
      .dateTime(new Date(moment), {
        hour: 'numeric',
        minute: '2-digit',
        numberingSystem: 'latn',
        // The list of the browser says "2:25 AM" for French in Tunisia, which nobody writes there.
        hourCycle: isFrench ? 'h23' : undefined,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      })
      // "2:25" and "AM" stay on one line.
      .replace(/\s/g, '\u00a0')
}

const MINUTE = 60_000

/** Why nothing was ordered, or why there is no checkout, and what a buyer can do. */
export function CheckoutSays({ says }: { says: Says }) {
  const t = useTranslations('Checkout')
  const inBag = useTranslations('Bag')
  const clock = useClock()
  const toBag = (
    <Link href="/bag" className="inline-block py-2.5 underline underline-offset-4 hover:text-accent">
      {t('toBag')}
    </Link>
  )

  switch (says.is) {
    case 'changed':
      return (
        <>
          <p>{t('changed')}</p>
          <ul className="mt-2 list-disc ps-5">
            {says.what.map((what) => (
              <li key={what}>{t(what)}</li>
            ))}
          </ul>
        </>
      )
    case 'inTheWay':
      if (says.lines.length === 0) return <p>{t('failed')}</p>
      return (
        <>
          <p>{t('inTheWay')}</p>
          <ul className="mt-2 grid gap-1 wrap-anywhere">
            {says.lines.map(({ code, name, colour, size, problem }) => (
              <li key={code}>
                <bdi>{`${name} – ${colour} – ${size}`}</bdi>
                <span className="block font-semibold">{t(problem)}</span>
              </li>
            ))}
          </ul>
          <p>{toBag}</p>
        </>
      )
    case 'noCheckout':
      return (
        <>
          <p>{inBag('noCheckout')}</p>
          {says.why.map((why) => (
            <p key={why}>{inBag(why)}</p>
          ))}
          <p>{toBag}</p>
        </>
      )
    case 'over':
      // The next whole minute: the clock shows no seconds, and a press before the moment would be refused again.
      return <p>{t('over', { time: clock(Math.ceil(Date.parse(says.until) / MINUTE) * MINUTE) })}</p>
    case 'empty':
    case 'lost':
      return (
        <>
          <p>{t(says.is)}</p>
          <p>{toBag}</p>
        </>
      )
    default:
      return <p>{t(says.is)}</p>
  }
}
