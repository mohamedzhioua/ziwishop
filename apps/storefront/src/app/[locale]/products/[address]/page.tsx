import type { Metadata } from 'next'
import { getFormatter, getLocale, getTranslations } from 'next-intl/server'
import Image from 'next/image'

import { ProductFacts } from '@/components/product-facts'
import { SizeGuide } from '@/components/size-guide'
import { heroPhoto } from '@/content/sample'
import { Link } from '@/i18n/navigation'
import { languages } from '@/i18n/routing'
import { readProduct } from '@/lib/api'
import { priceText } from '@/lib/price'

// Kept for a minute, and made when it is first asked for: the build asks the API for nothing (docs/adr/0027).
export const revalidate = 60
export function generateStaticParams() {
  return []
}

type Props = PageProps<'/[locale]/products/[address]'>

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await readProduct((await params).address, await getLocale())
  return { title: `${product.name} – ${product.colour.name}` }
}

export default async function ProductPage({ params }: Props) {
  const product = await readProduct((await params).address, await getLocale())
  const { colour, description, facts, inMainLanguage, mainLanguage, otherColours, sizeGuide } = product
  const t = await getTranslations()
  const format = await getFormatter()
  const lowest = priceText(format, colour.lowestPrice)

  // A text that is missing in the reader's language came in the main one, and says so to a screen reader.
  const said = (path: string, text: string) =>
    inMainLanguage.includes(path) ? (
      <span lang={mainLanguage} dir={languages[mainLanguage].dir}>
        {text}
      </span>
    ) : (
      text
    )

  return (
    <div className="grid border-t border-line lg:grid-cols-5">
      {/* On a phone the photograph is cropped to a square, so it is drawn wider than the screen. */}
      <Image
        src={heroPhoto.src}
        width={heroPhoto.width}
        height={heroPhoto.height}
        alt={t('Sample.hero.photo')}
        sizes="(min-width: 64rem) 60vw, (min-width: 48rem) 100vw, 150vw"
        loading="eager"
        fetchPriority="high"
        className="aspect-square w-full self-start bg-tile object-cover object-[82%_50%] md:aspect-3/2 lg:col-span-3"
      />
      <div className="px-gutter pt-6 lg:col-span-2 lg:pt-10">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h1 className="text-h2">{said('/name', product.name)}</h1>
          <p className="text-lead whitespace-nowrap">
            {colour.samePrice ? lowest : t('Product.from', { price: lowest })}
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

        <section className="mt-4 border-t border-line pt-4">
          <h2 className="font-text text-body">{t('Product.sizes')}</h2>
          <ul className="mt-3">
            {colour.variants.map(({ size, code, price }) => (
              <li key={code} className="flex justify-between gap-4 border-t border-line py-2.5 last:border-b">
                <span>{size}</span>
                <span>{priceText(format, price)}</span>
              </li>
            ))}
          </ul>
          {sizeGuide && <SizeGuide guide={sizeGuide} said={said} />}
        </section>

        <ProductFacts facts={facts} model={colour.model} care={facts.care && said('/facts/care', facts.care)} />
      </div>
    </div>
  )
}
