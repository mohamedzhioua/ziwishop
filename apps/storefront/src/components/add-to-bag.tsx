'use client'

import { useTranslations } from 'next-intl'

import { useIsReady } from '@/lib/is-ready'
import { isSecondPress } from '@/lib/second-press'

import { Outcome } from './outcome'
import { useChosenSize } from './size-choice'
import { useAdding } from './use-adding'

/**
 * Puts one piece of the chosen size into the bag, and says so. Until a size is chosen the button says that it is missing, and
 * leads there. How many pieces it shall be is chosen in the bag.
 */
export function AddToBag() {
  const t = useTranslations('AddToBag')
  const size = useChosenSize()
  const code = size?.code
  const { said, setSaid, add, isSending } = useAdding(code)
  const isReady = useIsReady()

  function press(click: { detail: number }) {
    if (size) return void add(size, click)
    if (isSecondPress('', click)) return
    setSaid([{ reason: null }])
    document.querySelector<HTMLInputElement>('input[name=size]:enabled')?.focus()
  }

  return (
    <>
      <button
        type="button"
        disabled={!isReady}
        // Not `disabled`: the keyboard would lose its place.
        aria-disabled={isSending(code) || undefined}
        onClick={press}
        className="slow-to-fade mt-3 min-h-12 w-full cursor-pointer bg-accent px-6 py-3 text-on-accent hover:underline noscript:hidden"
      >
        {t(code ? 'add' : 'chooseSize')}
      </button>
      <noscript>
        <p className="mt-3">{t('noScript')}</p>
      </noscript>
      {/* One line has its place already. */}
      <p role="status" className="mt-2 min-h-lh wrap-anywhere noscript:hidden">
        {said
          .filter((one) => one.chosen === code)
          .map((one) => (
            <span key={one.size?.code ?? ''} className="block">
              <Outcome {...one} />
            </span>
          ))}
      </p>
    </>
  )
}
