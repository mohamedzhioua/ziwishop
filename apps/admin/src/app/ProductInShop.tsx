import { useMutation } from '@tanstack/react-query'
import type { AdminProduct } from '@ziwishop/api-client'
import { useTranslations } from 'use-intl'
import { wrongFields } from '../lib/wrongFields'
import { productShowOrHide } from './productQuery'
import { ProductState } from './ProductState'

interface Props {
  product: AdminProduct
  /** Whether something was typed that is not saved yet. */
  unsaved: boolean
}

/**
 * Whether buyers can see the product, and the action that changes it. It stands beside the save. What is typed and not
 * saved would not be shown: so "Show in the shop" waits until nothing is. "Hide" never waits, and touches nothing typed.
 */
export function ProductInShop({ product, unsaved }: Props) {
  const t = useTranslations('InShop')
  const { mutate, status, variables, error } = useMutation(productShowOrHide)
  const isShown = product.state === 'in-shop'
  const needs = wrongFields(error).filter(({ code }) => code === 'missing')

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
      {unsaved && !isShown ? (
        <p className="mt-3">{t('unsaved')}</p>
      ) : (
        <button
          type="button"
          // After the answer the other button stands here. The second click of a double click is not meant for it.
          onClick={({ detail }) => {
            if (detail < 2 && status !== 'pending') mutate({ product, show: !isShown })
          }}
          className={`mt-3 min-h-11 rounded border px-4 text-sm font-medium ${isShown ? 'border-line hover:bg-page' : 'border-ink bg-ink text-panel'}`}
        >
          {t(isShown ? 'hide' : 'show')}
        </button>
      )}
      <div role="status" className={`not-empty:mt-3 ${status === 'error' ? 'text-problem' : 'text-ink-soft'}`}>
        {status === 'pending' && t('working')}
        {status === 'success' && t(isShown ? 'shown' : 'hidden')}
        {status === 'error' && needs.length === 0 && t('notCertain')}
        {/* What was missing is over as soon as the product is saved again. */}
        {variables?.product.version === product.version && (
          <>
            {needs.some(({ field }) => field.endsWith('/name')) && <p>{t('needsNames')}</p>}
            {needs.some(({ field }) => field === '/colours') && <p>{t('needsColour')}</p>}
          </>
        )}
      </div>
    </section>
  )
}
