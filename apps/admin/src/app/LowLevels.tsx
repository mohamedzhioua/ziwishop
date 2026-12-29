import { useQueryClient } from '@tanstack/react-query'
import type { AdminProduct, Size } from '@ziwishop/api-client'
import { useState } from 'react'
import { useTranslations } from 'use-intl'
import { piecesFrom } from '../lib/pieces'
import { Form, type FormFields } from './Form'
import { Name } from './Name'
import { productQuery } from './productQuery'
import { lowLevelsSave, type LowLevelsChange } from './stockQuery'
import { VariantField } from './VariantField'

interface Props {
  product: AdminProduct
  /** The list that all products share, in its order. */
  sizes: Size[]
}

/**
 * With how many pieces each size of each colour is low. No piece moves here, so it is a form of its own under the stock, with
 * an answer of its own.
 */
export function LowLevels({ product, sizes }: Props) {
  const t = useTranslations('LowStock')
  const queryClient = useQueryClient()
  const [opened, setOpened] = useState(1)

  /** A new form with the low levels of now. What was typed elsewhere on the page stays. */
  function openAgain() {
    setOpened(opened + 1)
    void queryClient.invalidateQueries({ queryKey: productQuery(product.id).queryKey })
    // The button that was pressed is gone. The keyboard begins again at the title.
    document.getElementById('low-levels')?.focus()
  }

  return (
    <section aria-labelledby="low-levels" className="mt-12 max-w-2xl">
      <h2 id="low-levels" tabIndex={-1} className="text-lg font-semibold">
        {t('lowLevel')}
      </h2>
      <p className="mt-2 text-ink-soft">{t('levelAbout')}</p>
      <Form
        key={opened}
        stored={{ lines: [] }}
        saving={lowLevelsSave(product.id)}
        asks="questionLevels"
        onDiscard={openAgain}
        className="max-w-2xl"
      >
        {(form) => <LevelFields {...form} product={product} sizes={sizes} />}
      </Form>
    </section>
  )
}

function LevelFields({
  values: { lines },
  change,
  sent,
  wrong,
  product: { colours, stock, mainLanguage },
  sizes,
}: FormFields<LowLevelsChange> & Props) {
  const t = useTranslations()
  // To change nothing is no mistake of one size, so the first field says it.
  const [first] = colours.flatMap(({ variants }) => variants)
  const hasNoLevel = lines.length === 0 && wrong.some(({ field }) => field === '/lines')

  return (
    <table aria-labelledby="low-levels" className="w-full table-fixed">
      <thead className="text-sm text-ink-soft">
        <tr>
          <th scope="col" className="w-14 text-start font-normal md:w-28">
            {t('Products.size')}
          </th>
          <th scope="col" id="low-levels-typed" className="ps-2 text-start font-normal">
            {t('LowStock.lowLevel')}
          </th>
        </tr>
      </thead>
      {colours.map(({ id: colourId, texts, variants }) => (
        <tbody key={colourId} className="align-top">
          {variants.length > 0 && (
            <tr>
              <th
                scope="rowgroup"
                id={`low-levels-${colourId}`}
                colSpan={2}
                className="pt-3 text-start font-medium wrap-anywhere"
              >
                <Name texts={texts} mainLanguage={mainLanguage} />
              </th>
            </tr>
          )}
          {variants.map(({ id: variantId, sizeId, forSale }) => {
            const { lowLevel } = stock.find((line) => line.variantId === variantId)!
            const isHere = (line: LowLevelsChange['lines'][number]) => line.variantId === variantId
            const typed = lines.find(isHere)?.typed
            // A reason belongs to the number that was sent, and goes away when that one is changed.
            const sentAt = sent?.lines.findIndex(isHere) ?? -1
            const isSent = sent?.lines[sentAt]?.typed === typed
            const code = isSent ? wrong.find(({ field }) => field.startsWith(`/lines/${sentAt}/`))?.code : undefined
            return (
              <tr key={variantId}>
                <th scope="row" className="py-1 text-start font-normal">
                  <span id={`low-levels-${variantId}`} className="flex min-h-11 items-center wrap-anywhere">
                    <bdi>{sizes.find(({ id }) => id === sizeId)?.name}</bdi>
                  </span>
                  {!forSale && <span className="block text-sm text-ink-soft">{t('Variants.noLongerSold')}</span>}
                </th>
                <VariantField
                  id={`low-levels-typed-${variantId}`}
                  labels={`low-levels-typed low-levels-${colourId} low-levels-${variantId}`}
                  className="ps-2"
                  isPieces
                  value={typed ?? String(lowLevel)}
                  reason={
                    hasNoLevel && variantId === first?.id ? t('LowStock.noLevel') : code && t(`FieldCode.${code}`)
                  }
                  onChange={(typed) => {
                    const others = lines.filter((line) => !isHere(line))
                    const line = { variantId, typed, seen: lowLevel }
                    // The level of now, typed back in any digits, is no change.
                    change({ lines: piecesFrom(typed) === lowLevel ? others : [...others, line] })
                  }}
                />
              </tr>
            )
          })}
        </tbody>
      ))}
    </table>
  )
}
