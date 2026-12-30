'use client'

import type { Bag } from '@ziwishop/api-client'
import { useFormatter, useLocale, useTranslations } from 'next-intl'
import Image from 'next/image'
import { useState } from 'react'

import { Link } from '@/i18n/navigation'
import { oneMore, piecesOf, setPieces, type Reason } from '@/lib/bag'
import { priceText } from '@/lib/price'
import { answered, isSecondPress } from '@/lib/second-press'

import { useLeaveFocusTo } from './leave-focus'
import { Refused } from './refused'
import { textsOf } from './texts-of'

/** Its name takes the keyboard when the line above it is taken out. */
export const idOfLine = (code: string) => `line-${code}`

interface Props {
  bag: Bag
  /** The place of this line in it. */
  at: number
  onSay: (words: string) => void
  onTakenOut: () => void
}

const step =
  'grid size-11 cursor-pointer place-content-center hover:text-accent aria-disabled:cursor-default aria-disabled:text-line'

/** One variant in the bag, with the number of its pieces. One that cannot be bought says why, and is not counted. */
export function BagLine({ bag, at, onSay, onTakenOut }: Props) {
  const { code, name, colour, size, address, picture, pieces, price, problem } = bag.lines[at]!
  const t = useTranslations('Bag')
  const format = useFormatter()
  const locale = useLocale()
  const said = textsOf(bag)
  const [reason, setReason] = useState<Reason | null>(null)
  const [isLeaving, setIsLeaving] = useState(false)
  /** So many presses on the steps wait for their answer. */
  const [waiting, setWaiting] = useState(0)
  // What has just sold out has no steps any more.
  const steps = useLeaveFocusTo(idOfLine(code))
  const isOnlyOne = pieces === 1
  /** For a screen reader: a bag can hold two sizes of one product. */
  const fullName = `${name} – ${colour} – ${size}`

  /** Presses on the two steps wait for each other, so each of them counts. */
  async function change(by: 1 | -1) {
    setReason(null)
    setWaiting((count) => count + 1)
    // The last piece goes with "Remove" alone, however fast somebody presses.
    const reason = await (by === 1 ? oneMore(locale, code) : setPieces(locale, code, (now) => Math.max(1, now - 1)))
    setWaiting((count) => count - 1)
    setReason(reason)
    const count = piecesOf(code)
    // None: a press before this one took the line out, and that was said.
    if (!reason && count > 0) onSay(t('now', { name: fullName, count }))
  }

  // The second click of a double one would meet the line that moves up. So all lines have this button together.
  async function takeOut(click: { detail: number }) {
    if (isSecondPress('takeOut', click) || isLeaving) return
    setIsLeaving(true)
    setReason(null)
    const reason = await setPieces(locale, code, () => 0)
    answered('takeOut')
    setIsLeaving(false)
    setReason(reason)
    if (reason) return
    onSay(t('takenOut', { name: fullName }))
    onTakenOut()
  }

  return (
    <li className="grid grid-cols-[6rem_1fr] gap-x-4 border-b border-line py-4 md:grid-cols-[8rem_1fr]">
      <div className="aspect-4/5 bg-tile">
        {picture && (
          // The name stands beside it.
          <Image
            src={picture.path}
            width={picture.width}
            height={picture.height}
            alt=""
            sizes="8rem"
            className={`size-full object-cover ${problem ? 'opacity-60' : ''}`}
          />
        )}
      </div>
      <div className="flex min-w-0 flex-col">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <h2 id={idOfLine(code)} tabIndex={-1} className="min-w-0 text-h3 wrap-anywhere">
            {address ? (
              <Link
                href={{ pathname: '/products/[address]', params: { address } }}
                className="underline-offset-4 hover:underline"
              >
                {said(`/lines/${at}/name`, name)}
              </Link>
            ) : (
              said(`/lines/${at}/name`, name)
            )}
          </h2>
          {price && (
            <p className={`whitespace-nowrap ${problem ? 'text-muted line-through' : ''}`}>
              {isOnlyOne ? priceText(format, price) : t('each', { price: priceText(format, price) })}
            </p>
          )}
        </div>
        <p className="mt-1 text-muted">{said(`/lines/${at}/colour`, colour)}</p>
        {/* The two signs keep a size in its own direction: "38-40" stays so in Arabic. */}
        <p className="text-muted">{t('size', { size: `\u2068${size}\u2069` })}</p>
        {problem && <p className="mt-2">{t(problem)}</p>}
        <div className="mt-auto flex items-end justify-between gap-4 pt-2">
          {problem === null || problem === 'not-enough' ? (
            <div
              ref={steps}
              role="group"
              aria-label={`${t('quantity')} – ${fullName}`}
              data-waiting={waiting > 0 || undefined}
              className="slow-to-fade flex border border-muted"
            >
              <button
                type="button"
                aria-label={t('fewer')}
                aria-disabled={isOnlyOne || undefined}
                onClick={() => isOnlyOne || change(-1)}
                className={step}
              >
                <span aria-hidden>−</span>
              </button>
              <span className="grid min-w-6 place-content-center tabular-nums">{pieces}</span>
              <button type="button" aria-label={t('more')} onClick={() => change(1)} className={step}>
                <span aria-hidden>+</span>
              </button>
            </div>
          ) : (
            <span />
          )}
          <button
            type="button"
            aria-disabled={isLeaving || undefined}
            onClick={takeOut}
            className="min-h-11 cursor-pointer underline underline-offset-4 hover:text-accent"
          >
            {t('takeOut')} <span className="sr-only">– {fullName}</span>
          </button>
        </div>
        <p role="status" className={reason ? 'mt-2' : undefined}>
          {reason && <Refused reason={reason} />}
        </p>
      </div>
    </li>
  )
}
