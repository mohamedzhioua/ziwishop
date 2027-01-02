import type { ShopProduct } from '@ziwishop/api-client'
import { getLocale } from 'next-intl/server'

import { getShop } from '@/i18n/shop'
import pictureAddress from '@/lib/picture-address'
import { priceForSearch } from '@/lib/price'
import { productAddress } from '@/lib/product-address'
import { wholeAddress } from '@/lib/shop-address'

/**
 * The facts of a product for search engines, unseen by a buyer: a `ProductGroup` as Google asks a shop for it that has one
 * page for each colour (docs/architecture/storefront-design.md). Only what the page shows may stand here.
 */
export async function SearchFacts({ id, name, description, facts, colour, otherColours, noCheckout }: ShopProduct) {
  const here = { shop: await getShop(), locale: await getLocale() }
  const canBuyHere = noCheckout.length === 0
  const image = colour.pictures.map(({ path }) => wholeAddress(pictureAddress({ src: path, width: 1600 })))

  const group = {
    '@context': 'https://schema.org',
    '@type': 'ProductGroup',
    productGroupID: id,
    name,
    // What is `undefined` is left out.
    description: description ?? undefined,
    brand: { '@type': 'Brand', name: 'ZIWI' },
    material: facts.fabric.map((share) => share.name).join('/') || undefined,
    variesBy: ['https://schema.org/color', 'https://schema.org/size'],
    hasVariant: [
      ...colour.variants.map(({ code, size, price, soldOut }) => ({
        '@type': 'Product',
        sku: code,
        name: `${name} – ${colour.name} – ${size}`,
        color: colour.name,
        size,
        image,
        // Only where one can buy (owner decision 0007). A size with few left is in stock like any other.
        offers: canBuyHere
          ? {
              '@type': 'Offer',
              url: productAddress(here, colour.address, code),
              price: priceForSearch(price),
              priceCurrency: price.currency,
              availability: `https://schema.org/${soldOut ? 'OutOfStock' : 'InStock'}`,
            }
          : undefined,
      })),
      // The page of another colour says the rest about it.
      ...otherColours.map(({ address }) => ({ url: productAddress(here, address) })),
    ],
  }

  // Staff typed these texts. Without a "<" none of them can end the script.
  const json = JSON.stringify(group).replaceAll('<', String.raw`\u003c`)
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />
}
