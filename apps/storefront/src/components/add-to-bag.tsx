'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'

import { Link } from '@/i18n/navigation'
import { addPiece, useBag, type Reason } from '@/lib/bag'
import { answered, isSecondPress } from '@/lib/second-press'

import { Refused } from './refused'
import { useChosenSize } from './size-choice'
import { textsOf } from './texts-of'

const never = () => () => {}

/** What a press led to. */
interface Said {
  /** The size that it was for. None: none was chosen, and that was said. */
  size?: { code: string; name: string }
  reason: Reason | null
  /** The size that was chosen when the answer came. Another choice after that makes it untrue. */
  chosen?: string
}

/**
 * Puts one piece of the chosen size into the bag, and says so. Until a size is chosen the button says that it is missing, and
 * leads there. How many pieces it shall be is chosen in the bag.
 */
export function AddToBag() {
  const t = useTranslations('AddToBag')
  const locale = useLocale()
  const size = useChosenSize()
  const code = size?.code
  const chosen = useRef(code)
  useEffect(() => {
    chosen.current = code
  }, [code])
  const [sending, setSending] = useState<string[]>([])
  /** More than one when several sizes were on their way together: the answer for one does not wipe away that for another. */
  const [said, setSaid] = useState<Said[]>([])
  // Until the script is there a press would do nothing.
  const isReady = useSyncExternalStore(
    never,
    () => true,
    () => false,
  )
  const isSending = code !== undefined && sending.includes(code)

  async function press(click: { detail: number }) {
    if (isSecondPress(code ?? '', click) || isSending) return
    if (!size || !code) {
      setSaid([{ reason: null }])
      document.querySelector<HTMLInputElement>('input[name=size]:enabled')?.focus()
      return
    }
    // What is said a second time is only heard when it was gone meanwhile.
    if (sending.length === 0) setSaid([])
    setSending((all) => [...all, code])
    const reason = await addPiece(locale, code)
    answered(code)
    setSending((all) => all.filter((one) => one !== code))
    setSaid((all) => [
      ...all.filter((one) => one.size && one.size.code !== code),
      { size, reason, chosen: chosen.current },
    ])
  }

  return (
    <>
      <button
        type="button"
        disabled={!isReady}
        // Not `disabled`: the keyboard would lose its place.
        aria-disabled={isSending || undefined}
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

function Outcome({ size: asked, reason, chosen }: Said) {
  const t = useTranslations('AddToBag')
  const { bag } = useBag()
  if (!asked) return t('chooseFirst')
  if (reason) {
    return (
      <>
        {/* The two signs keep a size in its own direction: "38-40" stays so in Arabic. */}
        {asked.code !== chosen && `${t('ofSize', { size: `\u2068${asked.name}\u2069` })} `}
        <Refused reason={reason} />
      </>
    )
  }

  const at = bag?.lines.findIndex((line) => line.code === asked.code) ?? -1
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
