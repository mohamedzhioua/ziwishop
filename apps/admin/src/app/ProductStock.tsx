import { useQueryClient } from '@tanstack/react-query'
import { Link, useLocation } from '@tanstack/react-router'
import type { AdminProduct, Size, WrongField } from '@ziwishop/api-client'
import { useEffect, useEffectEvent, useState } from 'react'
import { useFormatter, useTranslations } from 'use-intl'
import { piecesText } from '../lib/pieces'
import { Form, type FormFields } from './Form'
import { Name } from './Name'
import { Pieces } from './Pieces'
import { productQuery } from './productQuery'
import { StockHistory } from './StockHistory'
import { linesToSend, stockSave, type StockChange } from './stockQuery'
import { VariantField } from './VariantField'

interface Props {
  product: AdminProduct
  /** The list that all products share, in its order. */
  sizes: Size[]
}

/** What a person can say. The history knows more reasons: those come from elsewhere. */
const reasons = ['received', 'damaged', 'counted'] as const

/**
 * How many pieces there are of each size of each colour, and what happened to them. That is an action beside the save of the
 * product: one reason, a number for each size that it touches, and an answer of its own.
 */
export function ProductStock({ product, sizes }: Props) {
  const t = useTranslations('Stock')
  const queryClient = useQueryClient()
  const { queryKey } = productQuery(product.id)
  const [opened, setOpened] = useState(1)
  // Stands beside what was typed: whoever has only chosen loses nothing.
  const [reason, setReason] = useState<StockChange['reason']>()

  // The list of low stock leads here. When the page opened this part was not there yet, so the router did not find it.
  const { hash } = useLocation()
  const goHere = useEffectEvent(() => {
    if (hash !== 'stock') return
    const title = document.getElementById(hash)
    title?.focus()
    title?.scrollIntoView()
  })
  useEffect(() => goHere(), [])

  /** A new form with the numbers of now. What was typed for the product stays. */
  function openAgain() {
    setOpened(opened + 1)
    setReason(undefined)
    void queryClient.invalidateQueries({ queryKey })
    // The button that was pressed is gone. The keyboard begins again at the title.
    document.getElementById('stock')?.focus()
  }

  /** Where another number stands by now than the one that was seen, that one is seen now. */
  function renew(typed: StockChange, refused: WrongField[]): StockChange {
    const now = queryClient.getQueryData(queryKey)?.stock
    const lines = typed.lines.map((line, at) => {
      const isOld = refused.some(({ field, code }) => code === 'changed' && field === `/lines/${at}/pieces`)
      const seen = isOld ? now?.find(({ variantId }) => variantId === line.variantId)?.pieces : undefined
      return { ...line, seen: seen ?? line.seen }
    })
    return { ...typed, lines }
  }

  return (
    <section aria-labelledby="stock" className="mt-12 max-w-2xl">
      <h2 id="stock" tabIndex={-1} className="text-lg font-semibold">
        {t('title')}
      </h2>
      <Form
        key={opened}
        stored={{ reason, lines: [] }}
        saving={stockSave(product.id)}
        isAction
        renew={renew}
        onSaved={() => setReason(undefined)}
        onDiscard={openAgain}
        className="max-w-2xl"
      >
        {(form) => <StockFields {...form} product={product} sizes={sizes} onChoose={setReason} />}
      </Form>
    </section>
  )
}

function StockFields({
  values,
  change,
  sent,
  wrong,
  product: { colours, stock, mainLanguage },
  sizes,
  onChoose,
}: FormFields<StockChange> & Props & { onChoose: (reason: StockChange['reason']) => void }) {
  const t = useTranslations()
  const format = useFormatter()
  const { reason, lines } = values
  const sentLines = sent ? linesToSend(sent) : []
  // Nothing to write is no mistake of one size, so the first field says it, or the first where 0 is typed.
  const firstId = lines[0]?.variantId ?? colours.flatMap(({ variants }) => variants)[0]?.id
  const hasNoNumber = linesToSend(values).length === 0 && wrong.some(({ field }) => field === '/lines')

  return (
    <>
      <fieldset>
        <legend className="text-sm">{t('Stock.whatHappened')}</legend>
        <div className="mt-1 flex flex-wrap gap-2">
          {reasons.map((one) => (
            <label
              key={one}
              className="flex min-h-11 items-center gap-2 rounded border border-line px-3 hover:bg-panel"
            >
              <input
                type="radio"
                name="reason"
                checked={reason === one}
                onChange={() => {
                  onChoose(one)
                  change({ ...values, reason: one })
                }}
                className="size-5 shrink-0 accent-ink"
              />
              {t(`Stock.${one}`)}
            </label>
          ))}
        </div>
      </fieldset>
      <table aria-labelledby="stock" className="mt-4 w-full table-fixed">
        <thead className="text-sm text-ink-soft">
          <tr>
            <th scope="col" className="w-14 text-start font-normal md:w-28">
              {t('Products.size')}
            </th>
            <th scope="col" className="w-24 ps-2 text-end font-normal">
              {t('Stock.pieces')}
            </th>
            {/* The fields have their room from the start, so nothing moves when they come. */}
            {reason ? (
              <th scope="col" id="stock-typed" className="ps-2 text-start font-normal md:w-44">
                {t(`Stock.${reason}`)}
              </th>
            ) : (
              <td className="md:w-44" />
            )}
            <td className="w-20 md:w-auto" />
          </tr>
        </thead>
        {colours.map(({ id: colourId, texts, variants }) => (
          <tbody key={colourId} className="align-top">
            {variants.length > 0 && (
              <tr>
                <th
                  scope="rowgroup"
                  id={`stock-${colourId}`}
                  colSpan={4}
                  className="pt-3 text-start font-medium wrap-anywhere"
                >
                  <Name texts={texts} mainLanguage={mainLanguage} />
                </th>
              </tr>
            )}
            {variants.map(({ id: variantId, sizeId, forSale }) => {
              const line = stock.find((line) => line.variantId === variantId)!
              const others = lines.filter((line) => line.variantId !== variantId)
              const typed = lines.find((line) => line.variantId === variantId)?.typed ?? ''
              // A reason belongs to the number that was sent. It goes away when that one is changed, or what happened.
              const sentAt = sentLines.findIndex((line) => line.variantId === variantId)
              const isSent = sent?.reason === reason && sentLines[sentAt]?.typed === typed
              const code = isSent ? wrong.find(({ field }) => field.startsWith(`/lines/${sentAt}/`))?.code : undefined
              const labels = `stock-${colourId} stock-${variantId}`
              const size = <bdi>{sizes.find(({ id }) => id === sizeId)?.name}</bdi>
              return (
                <tr key={variantId}>
                  <th scope="row" className="py-1 text-start font-normal">
                    <span id={`stock-${variantId}`} className="flex min-h-11 items-center wrap-anywhere">
                      {size}
                    </span>
                    {/* On one line: it reaches below the number, where nothing stands. */}
                    {!forSale && (
                      <span className="block text-sm whitespace-nowrap text-ink-soft">
                        {t('Variants.noLongerSold')}
                      </span>
                    )}
                  </th>
                  <td className="py-1 ps-2">
                    <span className="flex min-h-11 flex-col justify-center text-end tabular-nums">
                      <Pieces {...line} />
                    </span>
                  </td>
                  {reason ? (
                    <VariantField
                      id={`stock-typed-${variantId}`}
                      labels={`stock-typed ${labels}`}
                      className="ps-2"
                      isPieces
                      value={typed}
                      reason={
                        hasNoNumber && variantId === firstId ? (
                          t(lines.length > 0 ? 'Stock.onlyZero' : 'Stock.noNumber')
                        ) : code === 'changed' ? (
                          t('Stock.changed', { pieces: piecesText(format, line.pieces) })
                        ) : code === 'promised' ? (
                          <Promised variantId={variantId} />
                        ) : (
                          code && t(`FieldCode.${code}`)
                        )
                      }
                      onChange={(typed) => {
                        const typedLine = { variantId, typed, seen: line.pieces }
                        change({ ...values, lines: typed ? [...others, typedLine] : others })
                      }}
                    />
                  ) : (
                    <td />
                  )}
                  <td className="py-1 ps-2 text-end">
                    <StockHistory variantId={variantId} labels={labels}>
                      <Name texts={texts} mainLanguage={mainLanguage} /> {size}
                    </StockHistory>
                  </td>
                </tr>
              )
            })}
          </tbody>
        ))}
      </table>
    </>
  )
}

/** Why a count is refused that leaves too few for the buyers, and the way to their orders: one of them has to be called. */
function Promised({ variantId }: { variantId: string }) {
  const t = useTranslations()

  return (
    <>
      {t('FieldCode.promised')}{' '}
      {/* A new tab: what was typed here stays. Whoever comes back sees how many are promised now. */}
      <Link
        to="/orders"
        search={{ variant: variantId }}
        target="_blank"
        className="flex min-h-11 items-center text-ink underline underline-offset-4"
      >
        {t('Orders.holders')}
      </Link>
    </>
  )
}
