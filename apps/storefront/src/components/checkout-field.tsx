import { useTranslations } from 'next-intl'
import type { ComponentProps } from 'react'

import { MOST, type Wrong } from '@/lib/checkout'
import type { Field } from '@/lib/typed'

import { EMAIL, FormField } from './form-field'

/** How a phone fills a field in by itself, and which keyboard it shows. */
const HOW: Record<Field, ComponentProps<'input'>> = {
  email: EMAIL,
  // It is read from left to right in Arabic too.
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

/** One field of the checkout, with its words. */
export function CheckoutField({ name, typed, wrong, hint, isSent }: Props) {
  const t = useTranslations('Checkout')
  const sentence = {
    // The second line is never missing.
    missing: name === 'addressLine2' ? null : t(`missing.${name}`),
    tooLong: t('tooLong', { most: MOST[name] }),
    notValid: t(name === 'email' ? 'notValidEmail' : 'notValid'),
  }

  return (
    <FormField
      name={name}
      label={t(name)}
      hint={hint}
      wrong={wrong && sentence[wrong]}
      {...HOW[name]}
      defaultValue={typed}
      readOnly={isSent}
      aria-required={name !== 'addressLine2'}
    />
  )
}
