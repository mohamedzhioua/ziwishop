import { useLocale } from 'next-intl'
import { useEffect, useRef, useState } from 'react'

import { addPiece, type Reason } from '@/lib/bag'
import { answered, isSecondPress } from '@/lib/second-press'

interface Size {
  /** The code of the variant. */
  code: string
  name: string
}

/** What a press led to. */
export interface Said {
  /** The size that it was for. None: none was chosen, and that was said. */
  size?: Size
  reason: Reason | null
  /** The size that was chosen when the answer came. Another choice after that makes it untrue. A card has no choice. */
  chosen?: string
}

/**
 * Puts one piece of a size into the bag, and keeps what is to be said about it: on the page of a product and on a card.
 * `chosen` is the code of the size that is chosen there now.
 */
export function useAdding(chosen?: string) {
  const locale = useLocale()
  const now = useRef(chosen)
  useEffect(() => {
    now.current = chosen
  }, [chosen])
  const [sending, setSending] = useState<string[]>([])
  /** More than one when several sizes were on their way together: the answer for one does not wipe away that for another. */
  const [said, setSaid] = useState<Said[]>([])

  async function add(size: Size, click: { detail: number }) {
    const { code } = size
    if (isSecondPress(code, click) || sending.includes(code)) return
    // What is said a second time is only heard when it was gone meanwhile.
    if (sending.length === 0) setSaid([])
    setSending((all) => [...all, code])
    const reason = await addPiece(locale, code)
    answered(code)
    setSending((all) => all.filter((one) => one !== code))
    setSaid((all) => [
      ...all.filter((one) => one.size && one.size.code !== code),
      { size, reason, chosen: now.current },
    ])
  }

  return { said, setSaid, add, isSending: (code?: string) => code !== undefined && sending.includes(code) }
}
