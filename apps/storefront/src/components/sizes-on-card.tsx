'use client'

import type { ShopListedProduct } from '@ziwishop/api-client'
import { useTranslations } from 'next-intl'

import { useIsReady } from '@/lib/is-ready'

import { Outcome } from './outcome'
import { useAdding } from './use-adding'

interface Props {
  /** The id of the name of the product: it is the name of this list too. */
  labelledBy: string
  /** `price`: written out, and only where it is another one than the card says. */
  sizes: (Omit<ShopListedProduct['sizes'][number], 'price'> & { price: string | null })[]
}

/**
 * The sizes on a card. One tap puts one piece into the bag. What came of it stands on the lower edge of the picture, so
 * nothing moves. They come with the page, so until the script is there, and without one, they can only be read.
 */
export function SizesOnCard({ labelledBy, sizes }: Props) {
  const t = useTranslations()
  const isReady = useIsReady()
  const { said, add, isSending } = useAdding()
  // A size stands in the middle of its place, so that a finger does not find the one beside it. A long one gets more lines.
  const place =
    'inline-flex min-h-11 max-w-full min-w-9 flex-wrap items-center justify-center gap-x-1 px-2 py-1 wrap-anywhere'

  return (
    <>
      <ul aria-labelledby={labelledBy} className="flex flex-wrap ps-1 text-small">
        {sizes.map(({ size, code, price, soldOut }) => {
          const ownPrice = price && <span className="whitespace-nowrap text-muted">{price}</span>
          return (
            <li key={code} className="max-w-full">
              {isReady && !soldOut ? (
                <button
                  type="button"
                  // Not `disabled`: the keyboard would lose its place.
                  aria-disabled={isSending(code) || undefined}
                  onClick={(click) => add({ code, name: size }, click)}
                  className={`${place} slow-to-fade cursor-pointer underline-offset-4 hover:underline focus-visible:-outline-offset-2`}
                >
                  <span className="sr-only">{t('SizeOnCard.add', { size })}</span>
                  <bdi aria-hidden="true">{size}</bdi> {ownPrice}
                </button>
              ) : (
                <span className={place}>
                  <bdi className={soldOut ? 'text-muted line-through' : undefined}>{size}</bdi> {ownPrice}{' '}
                  {soldOut && <span className="sr-only">{t('Product.soldOut')}</span>}
                </span>
              )}
            </li>
          )
        })}
      </ul>
      {/* As large as the picture. Only a link in it takes clicks: all others go through it, to the product. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex aspect-4/5 items-end p-2">
        <p role="status" className="w-full text-small wrap-anywhere [&_a]:pointer-events-auto">
          {said.map((one) => (
            <span key={one.size?.code} className="block bg-page px-2 py-1.5 empty:hidden">
              <Outcome {...one} />
            </span>
          ))}
        </p>
      </div>
    </>
  )
}
