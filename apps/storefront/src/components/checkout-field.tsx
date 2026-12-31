import { useTranslations } from 'next-intl'
import type { ComponentProps } from 'react'

import { MOST, type Wrong } from '@/lib/checkout'
import type { Field } from '@/lib/typed'

/** How a phone fills a field in by itself, and which keyboard it shows. */
const HOW: Record<Field, ComponentProps<'input'>> = {
  // These two are read from left to right in Arabic too.
  email: { type: 'email', autoComplete: 'email', dir: 'ltr' },
  phone: { type: 'tel', autoComplete: 'tel', dir: 'ltr' },
  name: { autoComplete: 'name' },
  addressLine1: { autoComplete: 'address-line1' },
  addressLine2: { autoComplete: 'address-line2' },
  postcode: { autoComplete: 'postal-code' },
  town: { autoComplete: 'address-level2' },
}

interface Props {
  name: Field
  typed?: string
  wrong?: Wrong
  /** Why it is asked for. */
  hint?: string
  /** The order is on its way: what is typed now would not go with it. */
  isSent: boolean
}

/** One field of the checkout. Its label stays above it, and what is wrong with it stands below it. */
export function CheckoutField({ name, typed, wrong, hint, isSent }: Props) {
  const t = useTranslations('Checkout')
  const sentence = {
    // The second line is never missing.
    missing: name === 'addressLine2' ? null : t(`missing.${name}`),
    tooLong: t('tooLong', { most: MOST[name] }),
    notValid: t(name === 'email' ? 'notValidEmail' : 'notValid'),
  }
  const about = [hint && `${name}-hint`, wrong && `${name}-wrong`].filter(Boolean).join(' ')

  return (
    <div className="grid gap-2">
      <label htmlFor={name}>{t(name)}</label>
      <input
        id={name}
        name={name}
        type="text"
        // A Latin address stays in its order in an Arabic page, and stands where the lines of that page start.
        dir="auto"
        // No word list knows names and streets.
        spellCheck={false}
        {...HOW[name]}
        defaultValue={typed}
        readOnly={isSent}
        aria-required={name !== 'addressLine2'}
        aria-invalid={wrong !== undefined}
        aria-describedby={about || undefined}
        // Under 16 pixels an iPhone makes the whole page larger when a field is touched.
        className="min-h-12 w-full border border-muted px-3 text-lead [text-align:match-parent] aria-invalid:border-2 aria-invalid:border-ink"
      />
      {hint && (
        <p id={`${name}-hint`} className="text-small text-pretty text-muted">
          {hint}
        </p>
      )}
      {wrong && (
        <p id={`${name}-wrong`} className="font-semibold">
          {sentence[wrong]}
        </p>
      )}
    </div>
  )
}
