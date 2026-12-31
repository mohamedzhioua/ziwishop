import type { ShopListedProduct } from '@ziwishop/api-client'
import { useFormatter, useTranslations } from 'next-intl'
import { useId, type ComponentProps, type ReactNode } from 'react'

import { Link } from '@/i18n/navigation'
import { priceText } from '@/lib/price'

import { CardPicture } from './card-picture'
import { SizesOnCard } from './sizes-on-card'

interface Props extends ComponentProps<typeof CardPicture> {
  name: ReactNode
  label: ShopListedProduct['label']
  /** Those that the country sells, in the order of staff. The card shows the first one and leads to it. */
  colours: ShopListedProduct['colours']
  /** Those of that first colour. */
  sizes: ShopListedProduct['sizes']
}

/** A product in a list: one link, and beside it the sizes, which go into the bag from here. */
export function ProductCard({ name, label, colours, sizes, ...picture }: Props) {
  const t = useTranslations()
  const format = useFormatter()
  const id = useId()
  const { address, lowestPrice, samePrice } = colours[0]!
  const lowest = priceText(format, lowestPrice)

  return (
    <div className="relative">
      <Link
        href={{ pathname: '/products/[address]', params: { address } }}
        className="group relative block focus-visible:z-10"
      >
        <CardPicture {...picture} />
        <div className="px-3 pt-3">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <h2 id={id} className="font-text text-body group-hover:underline">
              {name}
            </h2>
            {/* It stands on the picture, but a screen reader says it after the name. */}
            {label && (
              <p className="absolute start-2 top-2 bg-page px-2 py-0.5 text-small">
                {t(label === 'new' ? 'New.label' : 'Product.soldOut')}
              </p>
            )}
            <p className="whitespace-nowrap">{samePrice ? lowest : t('Product.from', { price: lowest })}</p>
          </div>
          {colours.length > 1 && (
            <p className="text-small text-muted">{t('List.colours', { count: colours.length })}</p>
          )}
        </div>
      </Link>
      <SizesOnCard
        labelledBy={id}
        sizes={sizes.map(({ price, ...size }) => ({ ...size, price: price && priceText(format, price) }))}
      />
    </div>
  )
}
