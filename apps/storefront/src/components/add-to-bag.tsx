'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useState, useSyncExternalStore } from 'react'

import { Link } from '@/i18n/navigation'
import { addPiece, useBag, type Reason } from '@/lib/bag'

import { Refused } from './refused'
import { useChosenCode } from './size-choice'
import { textsOf } from './texts-of'

const never = () => () => {}

/**
 * Puts one piece of the chosen size into the bag, and says so. Until a size is chosen the button says that it is missing, and
 * leads there. How many pieces it shall be is chosen in the bag.
 */
export function AddToBag() {
  const t = useTranslations('AddToBag')
  const locale = useLocale()
  const code = useChosenCode()
  const [sending, setSending] = useState<string[]>([])
  /** What the last press led to, and for which size: another size makes it untrue. */
  const [said, setSaid] = useState<{ code?: string; reason: Reason | null }>()
  // Until the script is there a press would do nothing.
  const isReady = useSyncExternalStore(
    never,
    () => true,
    () => false,
  )
  const isSending = code !== undefined && sending.includes(code)

  async function press(clicks: number) {
    // The second click of a double one is no second wish. A key counts none.
    if (clicks > 1 || isSending) return
    if (!code) {
      setSaid({ reason: null })
      document.querySelector<HTMLInputElement>('input[name=size]:enabled')?.focus()
      return
    }
    // What is said a second time is only heard when it was gone meanwhile.
    setSaid(undefined)
    setSending((all) => [...all, code])
    const reason = await addPiece(locale, code)
    setSending((all) => all.filter((one) => one !== code))
    setSaid({ code, reason })
  }

  return (
    <>
      <button
        type="button"
        disabled={!isReady}
        // Not `disabled`: the keyboard would lose its place.
        aria-disabled={isSending || undefined}
        onClick={({ detail }) => press(detail)}
        className="slow-to-fade mt-3 min-h-12 w-full cursor-pointer bg-accent px-6 py-3 text-on-accent hover:underline noscript:hidden"
      >
        {t(code ? 'add' : 'chooseSize')}
      </button>
      <noscript>
        <p className="mt-3">{t('noScript')}</p>
      </noscript>
      {/* One line has its place already. */}
      <p role="status" className="mt-2 min-h-lh wrap-anywhere noscript:hidden">
        {said && said.code === code && <Outcome {...said} />}
      </p>
    </>
  )
}

function Outcome({ code, reason }: { code?: string; reason: Reason | null }) {
  const t = useTranslations('AddToBag')
  const { bag } = useBag()
  if (!code) return t('chooseFirst')
  if (reason) return <Refused reason={reason} />

  const at = bag?.lines.findIndex((line) => line.code === code) ?? -1
  // Taken out in another tab since then.
  if (!bag || at === -1) return
  const { name, colour, size, pieces } = bag.lines[at]!
  const inBag = textsOf(bag)
  // The link is higher than its line, so that a finger finds it.
  return (
    <>
      {t('added')} {inBag(`/lines/${at}/name`, name)} – {inBag(`/lines/${at}/colour`, colour)} – <bdi>{size}</bdi>
      {pieces > 1 && ` (${pieces})`}{' '}
      <Link href="/bag" className="-my-2.5 inline-block py-2.5 underline underline-offset-4 hover:text-accent">
        {t('toBag')}
      </Link>
    </>
  )
}
