import { Link } from '@tanstack/react-router'
import type { Currency, FieldCode, Size } from '@ziwishop/api-client'
import type { ReactNode } from 'react'
import { useFormatter, useTranslations } from 'use-intl'
import { inTwoWays, priceFrom, typedPrice } from '../lib/price'
import type { SentVariant } from './productQuery'

interface Props {
  /** Every id in here begins with it. */
  id: string
  /** The list that all products share, in its order. */
  sizes: Size[]
  currencies: Currency[]
  variants: SentVariant[]
  /** Those of every colour of the product. */
  ofProduct: SentVariant[]
  /** The ones of this colour, as the last save sent them. */
  sent?: SentVariant[]
  /** What was wrong in them at a path such as `/1/code`. */
  reason: (path: string) => FieldCode | undefined
  onChange: (variants: SentVariant[]) => void
}

/**
 * Where there is no room for a column of each price, a size takes two lines: its code, then its prices. There the currency
 * stands above each price, because the head of the table is soon out of sight.
 */
const line = 'grid grid-cols-3 gap-x-2 @xl:grid-flow-col @xl:auto-cols-[6.5rem] @xl:grid-cols-[3.5rem_minmax(0,1fr)]'
const codeCell = 'col-span-2 @xl:col-span-1'

/** The sizes of one colour: ticked in the list that all products share, each with its code and a price in each currency. */
export function ColourSizes(props: Props) {
  const { id, sizes, currencies, variants, ofProduct, sent, reason, onChange } = props
  const t = useTranslations()
  const format = useFormatter()
  const placeOf = (sizeId: string) => sizes.findIndex((size) => size.id === sizeId)
  const bySize = (one: SentVariant, other: SentVariant) => placeOf(one.sizeId) - placeOf(other.sizeId)

  /**
   * It begins with the prices of the nearest size of the product, in each currency of the nearest that has one. Of two that
   * are as near, the one of this colour comes first, then the smaller one.
   */
  function tick(sizeId: string) {
    const distance = (variant: SentVariant) => Math.abs(placeOf(variant.sizeId) - placeOf(sizeId))
    const nearest = [...variants, ...ofProduct.toSorted(bySize)].toSorted(
      (one, other) => distance(one) - distance(other),
    )
    const prices = currencies.map((currency) => {
      const inCurrency = nearest.flatMap(({ prices }) => prices.filter((price) => price.currency === currency))
      return { currency, amount: inCurrency.find(({ amount }) => amount)?.amount ?? null }
    })
    const added = { sizeId, code: '', prices }
    onChange([...variants, added].toSorted(bySize))
  }

  return (
    <fieldset className="mt-4 min-w-0">
      <legend className="text-sm">{t('Sizes.title')}</legend>
      <div className="mt-1 flex flex-wrap gap-2">
        {sizes.map((size) => {
          const variant = variants.find(({ sizeId }) => sizeId === size.id)
          const isSaved = variant?.id !== undefined
          return (
            <label
              key={size.id}
              className={`flex min-h-11 items-center gap-2 rounded border px-3 ${isSaved ? 'border-transparent text-ink-soft' : 'border-line hover:bg-panel'}`}
            >
              <input
                type="checkbox"
                checked={variant !== undefined}
                aria-disabled={isSaved}
                aria-describedby={isSaved ? `${id}-saved` : undefined}
                onChange={() => {
                  if (!variant) tick(size.id)
                  else if (!isSaved) onChange(variants.filter((one) => one !== variant))
                }}
                className="size-5 shrink-0 accent-ink aria-disabled:accent-ink-soft"
              />
              <bdi>{size.name}</bdi>
            </label>
          )
        })}
      </div>
      {sizes.length === 0 && <p className="text-waiting">{t('Variants.empty')}</p>}
      {variants.some((variant) => variant.id) && (
        <p id={`${id}-saved`} className="mt-2 text-sm text-ink-soft">
          {t('Variants.saved')}
        </p>
      )}
      {/* A new tab: what was typed here stays. Whoever comes back sees the new size at once. */}
      <Link
        to="/products/sizes"
        target="_blank"
        className="inline-flex min-h-11 items-center text-sm underline underline-offset-4"
      >
        {t('Variants.list')}
      </Link>
      {variants.length > 0 && (
        <div className="@container mt-1">
          <table className="block">
            <thead className="block text-sm text-ink-soft">
              <tr className={line}>
                <th scope="col" className="text-start font-normal">
                  {t('Products.size')}
                </th>
                <th scope="col" id={`${id}-code`} className={`${codeCell} text-start font-normal`}>
                  {t('Products.code')}
                </th>
                {currencies.map((currency) => (
                  <th
                    key={currency}
                    scope="col"
                    id={`${id}-${currency}`}
                    className="sr-only text-start font-normal @xl:not-sr-only"
                  >
                    {t('Variants.price', { currency })}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="block">
              {variants.map((variant, at) => {
                const { sizeId, code, prices, forSale } = variant
                const row = `${id}-${sizeId}`
                const change = (changed: Partial<SentVariant>) =>
                  onChange(variants.with(at, { ...variant, ...changed }))
                // A reason belongs to the value that was sent, and goes away when that one is changed.
                const sentAt = sent?.findIndex((one) => one.sizeId === sizeId) ?? -1
                const before = sent?.[sentAt]
                const wrongCode = before?.code === code ? reason(`/${sentAt}/code`) : undefined
                return (
                  <tr key={sizeId} className={`${line} border-t border-line py-1`}>
                    <th scope="row" id={row} className="text-start font-normal">
                      <span className="flex min-h-13 items-center wrap-anywhere">
                        <bdi>{sizes[placeOf(sizeId)]?.name}</bdi>
                      </span>
                    </th>
                    <VariantField
                      id={`${row}-code`}
                      labels={`${id}-code ${row}`}
                      className={codeCell}
                      value={code}
                      reason={
                        wrongCode === 'not-valid' ? t('Variants.notACode') : wrongCode && t(`FieldCode.${wrongCode}`)
                      }
                      onChange={(code) => change({ code })}
                    >
                      {variant.id && (
                        <label className="flex min-h-11 items-center gap-2 text-sm">
                          <input
                            type="checkbox"
                            checked={!forSale}
                            onChange={() => change({ forSale: !forSale })}
                            aria-labelledby={`${row}-gone ${row}`}
                            className="size-5 shrink-0 accent-ink"
                          />
                          <span id={`${row}-gone`}>{t('Variants.noLongerSold')}</span>
                        </label>
                      )}
                    </VariantField>
                    {prices.map(({ currency, amount, typed }, nth) => {
                      const sentPrice = before?.prices[nth]
                      const isSent = sentPrice?.typed === typed && sentPrice?.amount === amount
                      const wrong = isSent ? reason(`/${sentAt}/prices/${nth}/amount`) : undefined
                      const written = (amount: number) => typedPrice(format, { amount, currency })
                      const parts = inTwoWays(typed ?? '', currency)
                      return (
                        <VariantField
                          key={currency}
                          id={`${row}-${currency}`}
                          labels={`${id}-${currency} ${row}`}
                          currency={currency}
                          value={typed ?? (amount === null ? '' : written(amount))}
                          hint={parts ? t('Variants.readAs', parts) : undefined}
                          reason={
                            wrong === 'missing' && typed?.trim()
                              ? t('Variants.notAPrice', { example: written(19990) })
                              : wrong === 'too-small'
                                ? t('Variants.smallestPrice', { smallest: written(1) })
                                : wrong && t(`FieldCode.${wrong}`)
                          }
                          onChange={(typed) => {
                            const amount = priceFrom(typed, currency)?.amount ?? null
                            change({ prices: prices.with(nth, { currency, typed, amount }) })
                          }}
                        />
                      )
                    })}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </fieldset>
  )
}

interface FieldProps {
  id: string
  /** The ids of its column and its row. Together they are its name. */
  labels: string
  className?: string
  /** Only a price has one. */
  currency?: Currency
  value: string
  /** What is good to know about the value, and no fault. */
  hint?: string
  reason?: string
  onChange: (value: string) => void
  /** What stands beside it, or below it where there is no room. */
  children?: ReactNode
}

function VariantField(props: FieldProps) {
  const { id, labels, className = '', currency, value, hint, reason, onChange, children } = props
  // What the keyboard of a phone does: digits for a price, and for a code capitals and no word in its place.
  const keyboard = currency
    ? ({ inputMode: 'decimal' } as const)
    : { autoCapitalize: 'characters', autoCorrect: 'off', spellCheck: false }

  return (
    <td className={`min-w-0 py-1 ${className}`}>
      {currency && (
        <span aria-hidden className="text-xs text-ink-soft @xl:hidden">
          {currency}
        </span>
      )}
      <div className="flex flex-wrap items-center gap-x-4">
        <input
          {...keyboard}
          dir="ltr"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-labelledby={labels}
          aria-invalid={reason !== undefined}
          aria-describedby={[hint && `${id}-hint`, reason && `${id}-wrong`].filter(Boolean).join(' ') || undefined}
          className="min-h-11 min-w-0 flex-1 basis-36 rounded border border-line bg-panel px-2 aria-invalid:border-problem md:max-w-52 md:px-3"
        />
        {children}
      </div>
      {/* It comes while somebody types, so a screen reader reads it out. For that it has to be there before its text. */}
      {currency && (
        <p id={`${id}-hint`} role="status" className="text-sm text-ink-soft not-empty:mt-1">
          {hint}
        </p>
      )}
      {reason && (
        <p id={`${id}-wrong`} className="mt-1 text-sm text-problem">
          {reason}
        </p>
      )}
    </td>
  )
}
