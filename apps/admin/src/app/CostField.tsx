import type { FieldCode } from '@ziwishop/api-client'
import type { ReactNode } from 'react'
import { useFormatter, useTranslations } from 'use-intl'
import { inTwoWays, priceFrom, typedPrice } from '../lib/price'
import type { TypedCost } from './settingsQuery'
import { ValueField } from './ValueField'

interface Props {
  id: string
  label: string
  /** What is paid with it, and what 0 does. */
  about: string
  value: TypedCost
  /** What to know about the amount that stands there now. It comes before how that one was read. */
  warning?: string
  reason?: FieldCode
  /** What to say of a text that is no amount. */
  notAnAmount?: 'notAnAmount' | 'notFreeFrom'
  /** Whether it does not count now, because of what stands beside it. */
  isOff?: boolean
  onChange: (value: TypedCost) => void
  /** What can be chosen in place of an amount. */
  children?: ReactNode
}

/** What a country asks for something: an amount in its currency, typed and read as every price is. Here it may be 0. */
export function CostField(props: Props) {
  const { id, label, about, value, warning, reason, notAnAmount = 'notAnAmount', isOff, onChange, children } = props
  const { currency, amount, typed } = value
  const t = useTranslations()
  const format = useFormatter()
  const written = (amount: number) => typedPrice(format, { amount, currency })
  const parts = inTwoWays(typed ?? '', currency)

  return (
    <div>
      <label id={`${id}-label`} htmlFor={id} className="text-sm">
        {label}
      </label>
      <p id={`${id}-about`} className="mb-1 text-sm text-ink-soft">
        {about}
      </p>
      <ValueField
        id={id}
        labels={`${id}-label`}
        about={`${id}-about`}
        currency={currency}
        isOff={isOff}
        value={typed ?? (amount === null ? '' : written(amount))}
        isWarning={warning !== undefined}
        hint={warning ?? (parts ? t('Variants.readAs', parts) : undefined)}
        reason={
          reason &&
          (amount !== null
            ? t(`FieldCode.${reason}`)
            : typed?.trim()
              ? t(`Settings.${notAnAmount}`, { example: written(5000) })
              : t('FieldCode.missing'))
        }
        onChange={(typed) => onChange({ currency, typed, amount: priceFrom(typed, currency)?.amount ?? null })}
      >
        {children}
      </ValueField>
    </div>
  )
}
