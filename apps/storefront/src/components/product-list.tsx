import type { ShopProductList } from '@ziwishop/api-client'

import { ProductCard } from './product-card'
import { languageOf, textsOf } from './texts-of'

/** The cards of one page of a list, edge to edge: two beside each other on a phone, four on a wide screen. */
export function ProductList({ list }: { list: ShopProductList }) {
  const said = textsOf(list)
  return (
    <ul className="mt-4 grid grid-cols-2 gap-x-0.5 gap-y-8 lg:grid-cols-4">
      {list.products.map(({ name, label, picture, colours }, at) => (
        <li key={colours[0]!.address}>
          <ProductCard
            name={said(`/products/${at}/name`, name)}
            label={label}
            colours={colours}
            picture={picture}
            language={languageOf(list, `/products/${at}/picture/text`)}
            isFirstRow={at < 4}
          />
        </li>
      ))}
    </ul>
  )
}
