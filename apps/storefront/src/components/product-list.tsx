import type { ShopProductList } from '@ziwishop/api-client'
import { NextIntlClientProvider } from 'next-intl'
import { getMessages } from 'next-intl/server'

import { ProductCard } from './product-card'
import { languageOf, textsOf } from './texts-of'

/** The cards of one page of a list, edge to edge: two beside each other on a phone, four on a wide screen. */
export async function ProductList({ list }: { list: ShopProductList }) {
  const said = textsOf(list)
  const { AddToBag, Product, Refused, SizeOnCard } = await getMessages()
  return (
    <NextIntlClientProvider messages={{ AddToBag, Product: { soldOut: Product.soldOut }, Refused, SizeOnCard }}>
      <ul className="mt-4 grid grid-cols-2 gap-x-0.5 gap-y-8 lg:grid-cols-4">
        {list.products.map(({ name, label, picture, colours, sizes }, at) => (
          <li key={colours[0]!.address}>
            <ProductCard
              name={said(`/products/${at}/name`, name)}
              label={label}
              colours={colours}
              sizes={sizes}
              picture={picture}
              language={languageOf(list, `/products/${at}/picture/text`)}
              isFirstRow={at < 4}
            />
          </li>
        ))}
      </ul>
    </NextIntlClientProvider>
  )
}
