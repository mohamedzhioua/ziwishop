'use client'

import { useTranslations } from 'next-intl'

import { MOST, type Reason } from '@/lib/bag'

/** Why the bag did not take a change, in a sentence for the buyer. */
export function Refused({ reason }: { reason: Reason }) {
  const t = useTranslations('Refused')
  return reason === 'tooManyOfOne' || reason === 'tooMany' ? t(reason, { most: MOST[reason] }) : t(reason)
}
