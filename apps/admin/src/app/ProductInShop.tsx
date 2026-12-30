import { useMutation } from '@tanstack/react-query'
import type { AdminProduct } from '@ziwishop/api-client'
import { useTranslations } from 'use-intl'
import { isBeingSaved, wrongFields } from '../lib/wrongFields'
import { productShowOrHide } from './productQuery'
import { ProductState } from './ProductState'

interface Props {
  product: AdminProduct
  /** Whether something was typed that is not saved yet. */
  unsaved: boolean
  /** Opens what the API holds now. */
  onOpenNew: () => void
}

/**
 * Whether buyers can see the product, and the action that changes it. It stands beside the save. What is typed and not
 * saved would not be shown: so "Show in the shop" waits until nothing is. "Hide" never waits, and touches nothing typed.
 */
export function ProductInShop({ product, unsaved, onOpenNew }: Props) {
  const t = useTranslations('InShop')
  const { mutate, status, variables, error } = useMutation(productShowOrHide)
  const isShown = product.state === 'in-shop'
  const wrong = wrongFields(error)
  const needs = wrong.filter(({ code }) => code === 'missing')
  // Somebody else saved it. "Hide" names no version: there the same code means that the API gave up.
  const changed = variables?.show === true && wrong.some(({ code }) => code === 'changed')
  // What was refused is over as soon as another version is here.
  const isSameVersion = variables?.product.version === product.version
  // What has changed would be refused again.
  const mustOpenNew = changed && isSameVersion
  // A size that is no longer sold helps no buyer, however many pieces of it there are. Nor does a piece that is promised.
  const forSale = product.colours.flatMap(({ variants }) => variants.filter((variant) => variant.forSale))
  const hasNoFreePiece =
    forSale.length > 0 &&
    product.stock.every((line) => line.pieces === line.promised || !forSale.some(({ id }) => id === line.variantId))

  return (
    <section
      aria-labelledby="in-shop"
      className="mt-8 rounded border border-line bg-panel p-4 xl:sticky xl:top-8 xl:mt-0"
    >
      <h2 id="in-shop" className="font-semibold">
        {t('title')}
      </h2>
      <ProductState {...product} />
      {product.state === 'not-shown' && <p className="mt-3 text-sm text-ink-soft">{t('first')}</p>}
      {hasNoFreePiece && (
        <>
          <p className="mt-3 text-sm text-ink-soft">{t('noPieces')}</p>
          <a href="#stock" className="flex min-h-11 w-fit items-center text-sm underline underline-offset-4">
            {t('typePieces')}
          </a>
        </>
      )}
      {unsaved && !isShown ? (
        <p className="mt-3">{t('unsaved')}</p>
      ) : (
        <button
          type="button"
          // After the answer the other button stands here. The second click of a double click is not meant for it.
          onClick={({ detail }) => {
            if (detail > 1 || status === 'pending') return
            if (mustOpenNew) onOpenNew()
            else mutate({ product, show: !isShown })
          }}
          className={`mt-3 min-h-11 rounded border px-4 text-sm font-medium ${isShown || mustOpenNew ? 'border-line hover:bg-page' : 'border-ink bg-ink text-panel'}`}
        >
          {t(mustOpenNew ? 'openNew' : isShown ? 'hide' : 'show')}
        </button>
      )}
      <div role="status" className={`not-empty:mt-3 ${status === 'error' ? 'text-problem' : 'text-ink-soft'}`}>
        {status === 'pending' && t('working')}
        {status === 'success' && t(isShown ? 'shown' : 'hidden')}
        {status === 'error' && needs.length === 0 && !changed && t(isBeingSaved(error) ? 'beingSaved' : 'notCertain')}
        {isSameVersion && (
          <>
            {changed && <p>{t('changed')}</p>}
            {needs.some(({ field }) => field.endsWith('/name')) && <p>{t('needsNames')}</p>}
            {needs.some(({ field }) => field === '/colours') && <p>{t('needsColour')}</p>}
          </>
        )}
      </div>
    </section>
  )
}
