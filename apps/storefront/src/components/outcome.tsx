'use client'

import { useTranslations } from 'next-intl'

import { Link } from '@/i18n/navigation'
import { useBag } from '@/lib/bag'

import { Refused } from './refused'
import { textsOf } from './texts-of'
import type { Said } from './use-adding'

/** What a press led to, in a sentence: the piece that is in the bag now, with the way there, or why it is not. */
export function Outcome({ size: asked, reason, chosen }: Said) {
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
