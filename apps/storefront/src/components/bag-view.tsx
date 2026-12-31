'use client'

import type { Bag } from '@ziwishop/api-client'
import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useState, type ReactNode } from 'react'

import type { Locale } from '@/i18n/routing'
import { lookAtBag, useBag } from '@/lib/bag'
import { endDoubt, isInDoubt, lastNumber } from '@/lib/checkout'
import { forgetTyped } from '@/lib/typed'

import { BagCosts } from './bag-costs'
import { BagLine, idOfLine } from './bag-line'
import { useLeaveFocusTo } from './leave-focus'
import { OtherBags } from './other-bags'

interface Props {
  /** Stands where the lines would be when there are none, and leads on. */
  empty: ReactNode
  /** Every country and language as they call themselves. The server says it once for every browser. */
  names: Record<Locale, string>
}

/** The bag of this browser: its lines, what they cost, and whether one can buy them. Every number comes from the API. */
export function BagView({ empty, names }: Props) {
  const t = useTranslations('Bag')
  const locale = useLocale()
  const { bag, failed } = useBag()
  /** For a screen reader: the last change. On the screen the line itself shows it. */
  const [said, say] = useState('')

  // The header stays when somebody comes here with a click, and what it knows can be old: prices and pieces are those of now.
  // On a page that has just been opened it knows nothing, and asks itself.
  const [knewBefore] = useState(bag !== null || failed)
  useEffect(() => {
    if (knewBefore) void lookAtBag(locale)
  }, [knewBefore, locale])

  if (!bag) {
    if (failed) return <Failed />
    return (
      // The foot of the page waits further down, so it does not jump.
      <p role="status" className="min-h-[60svh] px-gutter pt-6 text-lead text-muted noscript:hidden">
        {t('loading')}
      </p>
    )
  }

  /** The keyboard was on a line that is gone. It goes on to the one that takes its place, or to the title. */
  const onTakenOut = (at: number) => {
    const next = bag.lines[at + 1] ?? bag.lines[at - 1]
    document.getElementById(next ? idOfLine(next.code) : 'bag')?.focus()
  }

  return (
    <>
      <p role="status" className="sr-only">
        {said}
      </p>
      <p role="status" className="px-gutter text-muted">
        {failed && t('old')}
      </p>
      {/* A bag that is full again can hold what was ordered already, by a press that got no answer. */}
      {(bag.lines.length === 0 || isInDoubt(locale)) && <LastOrder bag={bag} />}
      {bag.lines.length === 0 ? (
        empty
      ) : (
        <div className="grid gap-x-16 gap-y-8 px-gutter pt-4 lg:grid-cols-[3fr_2fr]">
          <ul className="border-t border-line">
            {bag.lines.map((line, at) => (
              <BagLine key={line.code} bag={bag} at={at} onSay={say} onTakenOut={() => onTakenOut(at)} />
            ))}
          </ul>
          <BagCosts bag={bag} />
        </div>
      )}
      <OtherBags names={names} />
    </>
  )
}

/**
 * The number of the last order, for one day. Whoever loaded the checkout again after a purchase, or never got its answer, finds it
 * here. It is asked for again with each look at the bag. Without an answer it says so: silence would mean that there is none.
 */
function LastOrder({ bag }: { bag: Bag }) {
  const t = useTranslations()
  const locale = useLocale()
  /** Null: there is none, or nobody has asked yet. Undefined: no answer. */
  const [number, setNumber] = useState<string | null | undefined>(null)
  const [trying, setTrying] = useState(false)
  const button = useLeaveFocusTo('bag')
  const isEmpty = bag.lines.length === 0

  useEffect(() => {
    let isOld = false
    void lastNumber(locale).then((last) => isOld || setNumber(last))
    return () => {
      isOld = true
    }
  }, [bag, locale])

  // The buyer reads the number of what they had no answer to, and what they typed for it has served.
  useEffect(() => {
    if (!number || !isEmpty || !isInDoubt(locale)) return
    endDoubt(locale)
    forgetTyped(locale)
  }, [number, isEmpty, locale])

  async function tryAgain() {
    setTrying(true)
    setNumber(await lastNumber(locale))
    setTrying(false)
  }

  return (
    <div className={`px-gutter ${number === null ? '' : 'pt-4'}`}>
      <p role="status" className="max-w-[60ch] text-lead text-pretty">
        {/* The two signs keep the number in its own direction. */}
        {number && t(isEmpty ? 'Bag.lastOrder' : 'Bag.lastOrderInDoubt', { number: `\u2068${number}\u2069` })}
        {number === undefined && t('Bag.lastOrderUnknown')}
      </p>
      {number === undefined && (
        <button
          ref={button}
          type="button"
          aria-disabled={trying || undefined}
          onClick={() => trying || tryAgain()}
          className="cursor-pointer py-2.5 underline underline-offset-4 hover:text-accent"
        >
          {t('Unavailable.tryAgain')}
        </button>
      )}
      <p role="status" className="text-muted">
        {trying && t('Unavailable.trying')}
      </p>
    </div>
  )
}

function Failed() {
  const t = useTranslations()
  const locale = useLocale()
  const [trying, setTrying] = useState(false)
  const button = useLeaveFocusTo('bag')

  async function tryAgain() {
    setTrying(true)
    await lookAtBag(locale)
    setTrying(false)
  }

  return (
    <div className="grid justify-items-start gap-5 px-gutter pt-6">
      <p role="alert" className="max-w-[60ch] text-lead text-muted">
        {t('Bag.failed')}
      </p>
      <button
        ref={button}
        type="button"
        aria-disabled={trying || undefined}
        onClick={() => trying || tryAgain()}
        className="cursor-pointer bg-accent px-6 py-3 text-on-accent hover:underline"
      >
        {t('Unavailable.tryAgain')}
      </button>
      <p role="status" className="text-muted">
        {trying && t('Unavailable.trying')}
      </p>
    </div>
  )
}
