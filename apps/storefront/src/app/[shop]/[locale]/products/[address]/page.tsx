import type { Metadata } from 'next'
import { getFormatter, getLocale, getTranslations } from 'next-intl/server'

import { DeliveryAndReturns } from '@/components/delivery-and-returns'
import { ProductFacts } from '@/components/product-facts'
import { ProductPictures } from '@/components/product-pictures'
import { SearchFacts } from '@/components/search-facts'
import { SizeButtons } from '@/components/size-buttons'
import { ChosenPrice, SizeChoice } from '@/components/size-choice'
import { SizeGuide } from '@/components/size-guide'
import { textsOf } from '@/components/texts-of'
import { Link } from '@/i18n/navigation'
import { getShop } from '@/i18n/shop'
import { readProduct } from '@/lib/api'
import { priceText } from '@/lib/price'
import { productAddress } from '@/lib/product-address'

// Kept for a minute, and made when it is first asked for: the build asks the API for nothing (docs/adr/0027).
export const revalidate = 60
export function generateStaticParams() {
  return []
}

type Props = PageProps<'/[shop]/[locale]/products/[address]'>

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await getLocale()
  const { name, colour } = await readProduct((await params).address, locale)
  return {
    title: `${name} – ${colour.name}`,
    // The addresses of its sizes open this page too, so it says which one is its own (docs/architecture/storefront-design.md).
    alternates: { canonical: productAddress({ shop: await getShop(), locale }, colour.address) },
  }
}

export default async function ProductPage({ params }: Props) {
  const product = await readProduct((await params).address, await getLocale())
  const { colour, description, facts, otherColours, sizeGuide } = product
  const t = await getTranslations()
  const format = await getFormatter()
  const lowest = priceText(format, colour.lowestPrice)
  const said = textsOf(product)

  return (
    <div className="grid border-t border-line lg:grid-cols-5">
      <SearchFacts {...product} />
      <ProductPictures {...product} />
      <SizeChoice className="px-gutter pt-6 lg:col-span-2 lg:pt-10">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h1 className="text-h2">{said('/name', product.name)}</h1>
          <p className="text-lead whitespace-nowrap">
            <ChosenPrice>{colour.samePrice ? lowest : t('Product.from', { price: lowest })}</ChosenPrice>
          </p>
        </div>
        {description && <p className="mt-2 max-w-[60ch] text-muted">{said('/description', description)}</p>}

        <section className="mt-5 border-t border-line pt-4">
          <div className="flex justify-between gap-4">
            <h2 className="font-text text-body">{t('Product.colour')}</h2>
            <p className="text-muted">{said('/colour/name', colour.name)}</p>
          </div>
          {otherColours.length > 0 && (
            <div className="mt-1 flex flex-wrap items-center gap-x-5">
              <p id="other-colours" className="text-small text-muted">
                {t('Product.otherColours')}
              </p>
              <ul aria-labelledby="other-colours" className="flex flex-wrap gap-x-5">
                {otherColours.map(({ address, name }, at) => (
                  <li key={address}>
                    <Link
                      href={{ pathname: '/products/[address]', params: { address } }}
                      className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-accent"
                    >
                      {said(`/otherColours/${at}/name`, name)}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <SizeButtons variants={colour.variants} samePrice={colour.samePrice}>
          {sizeGuide && <SizeGuide guide={sizeGuide} said={said} />}
        </SizeButtons>

        <DeliveryAndReturns {...product} />
        <ProductFacts facts={facts} model={colour.model} care={facts.care && said('/facts/care', facts.care)} />
      </SizeChoice>
    </div>
  )
}
