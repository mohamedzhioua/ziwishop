import { Link } from '@tanstack/react-router'
import type { FieldCode, Size } from '@ziwishop/api-client'
import type { ReactNode } from 'react'
import { useFormatter, useTranslations } from 'use-intl'
import { priceFrom, typedPrice } from '../lib/price'
import type { SentVariant } from './productQuery'

interface Props {
  /** Every id in here begins with it. */
  id: string
  /** The list that all products share, in its order. */
  sizes: Size[]
  currency: string
  variants: SentVariant[]
  /** The same ones, as the last save sent them. */
  sent?: SentVariant[]
  /** What was wrong in them at a path such as `/1/code`. */
  reason: (path: string) => FieldCode | undefined
  onChange: (variants: SentVariant[]) => void
}

/** The sizes of one colour: ticked in the list that all products share, each with its code and its price. */
export function ColourSizes({ id, sizes, currency, variants, sent, reason, onChange }: Props) {
  const t = useTranslations()
  const format = useFormatter()
  const placeOf = ({ sizeId }: SentVariant) => sizes.findIndex((size) => size.id === sizeId)

  function tick(sizeId: string) {
    const added = { sizeId, code: '', price: null }
    onChange([...variants, added].toSorted((one, other) => placeOf(one) - placeOf(other)))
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
        <table className="mt-1 w-full table-fixed">
          <thead className="text-sm text-ink-soft">
            <tr>
              <th scope="col" className="w-14 text-start font-normal md:w-28">
                {t('Products.size')}
              </th>
              <th scope="col" id={`${id}-code`} className="ps-2 text-start font-normal">
                {t('Products.code')}
              </th>
              <th scope="col" id={`${id}-price`} className="w-26 ps-2 text-start font-normal md:w-36">
                {t('Variants.price', { currency })}
              </th>
            </tr>
          </thead>
          <tbody>
            {variants.map((variant, at) => {
              const { sizeId, code, price, typed, forSale } = variant
              const row = `${id}-${sizeId}`
              // A reason belongs to the value that was sent, and goes away when that one is changed.
              const sentAt = sent?.findIndex((one) => one.sizeId === sizeId) ?? -1
              const before = sent?.[sentAt]
              const wrongCode = before?.code === code ? reason(`/${sentAt}/code`) : undefined
              const wrongPrice = before?.typed === typed ? reason(`/${sentAt}/price`) : undefined
              return (
                <tr key={sizeId} className="align-top">
                  <th scope="row" id={row} className="text-start font-normal">
                    <span className="flex min-h-13 items-center wrap-anywhere">
                      <bdi>{sizes[placeOf(variant)]?.name}</bdi>
                    </span>
                  </th>
                  <VariantField
                    id={`${row}-code`}
                    labels={`${id}-code ${row}`}
                    value={code}
                    reason={
                      wrongCode === 'not-valid' ? t('Variants.notACode') : wrongCode && t(`FieldCode.${wrongCode}`)
                    }
                    onChange={(code) => onChange(variants.with(at, { ...variant, code }))}
                  >
                    {variant.id && (
                      <label className="flex min-h-11 items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={!forSale}
                          onChange={() => onChange(variants.with(at, { ...variant, forSale: !forSale }))}
                          aria-labelledby={`${row}-gone ${row}`}
                          className="size-5 shrink-0 accent-ink"
                        />
                        <span id={`${row}-gone`}>{t('Variants.noLongerSold')}</span>
                      </label>
                    )}
                  </VariantField>
                  <VariantField
                    id={`${row}-price`}
                    labels={`${id}-price ${row}`}
                    isPrice
                    value={typed ?? (price ? typedPrice(format, price) : '')}
                    reason={
                      wrongPrice === 'missing' && typed?.trim()
                        ? t('Variants.notAPrice', { example: typedPrice(format, { amount: 19990, currency }) })
                        : wrongPrice === 'too-small'
                          ? t('Variants.smallestPrice', { smallest: typedPrice(format, { amount: 1, currency }) })
                          : wrongPrice && t(`FieldCode.${wrongPrice}`)
                    }
                    onChange={(typed) =>
                      onChange(variants.with(at, { ...variant, typed, price: priceFrom(typed, currency) }))
                    }
                  />
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
    </fieldset>
  )
}

interface FieldProps {
  id: string
  /** The ids of its column and its row. Together they are its name. */
  labels: string
  isPrice?: boolean
  value: string
  reason?: string
  onChange: (value: string) => void
  /** What stands beside it, or below it where there is no room. */
  children?: ReactNode
}

function VariantField({ id, labels, isPrice, value, reason, onChange, children }: FieldProps) {
  // What the keyboard of a phone does: digits for a price, and for a code capitals and no word in its place.
  const keyboard = isPrice
    ? ({ inputMode: 'decimal' } as const)
    : { autoCapitalize: 'characters', autoCorrect: 'off', spellCheck: false }

  return (
    <td className="py-1 ps-2">
      <div className="flex flex-wrap items-center gap-x-4">
        <input
          {...keyboard}
          dir="ltr"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-labelledby={labels}
          aria-invalid={reason !== undefined}
          aria-describedby={reason && `${id}-wrong`}
          className="min-h-11 min-w-0 flex-1 basis-36 rounded border border-line bg-panel px-2 aria-invalid:border-problem md:max-w-52 md:px-3"
        />
        {children}
      </div>
      {reason && (
        <p id={`${id}-wrong`} className="mt-1 text-sm text-problem">
          {reason}
        </p>
      )}
    </td>
  )
}
