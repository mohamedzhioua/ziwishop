import type { ShopProduct } from '@ziwishop/api-client'
import { NextIntlClientProvider } from 'next-intl'
import { getFormatter, getMessages, getTranslations } from 'next-intl/server'
import type { ReactNode } from 'react'

import { priceText } from '@/lib/price'

import { AddToBag } from './add-to-bag'
import { SizeRadio } from './size-choice'

interface Props extends Pick<ShopProduct['colour'], 'variants' | 'samePrice'> {
  /** What belongs under the sizes: the size guide. */
  children?: ReactNode
}

/** The sizes of a colour, one button each, and the way into the bag. Where they differ in price, each says its own. */
export async function SizeButtons({ variants, samePrice, children }: Props) {
  const t = await getTranslations('Product')
  const format = await getFormatter()
  const { AddToBag: ofButton, Refused } = await getMessages()
  const allSoldOut = variants.every(({ soldOut }) => soldOut)

  return (
    <section className="mt-4 border-t border-line pt-4">
      <h2 id="sizes" className="font-text text-body">
        {t('sizes')}
      </h2>
      {allSoldOut && <p className="mt-1 text-muted">{t('allSoldOut')}</p>}
      <div role="radiogroup" aria-labelledby="sizes" className="mt-3 flex flex-wrap gap-1">
        {variants.map(({ size, code, price, soldOut, fewLeft }) => (
          <div key={code}>
            <label className="relative grid min-h-11 min-w-16 place-content-center justify-items-center px-3 py-1.5">
              <SizeRadio
                code={code}
                name={size}
                price={priceText(format, price)}
                soldOut={soldOut}
                describedBy={fewLeft ? `few-left-${code}` : undefined}
              />
              {/* A size is read in its own direction: "38-40" stays so in Arabic. */}
              <bdi className="relative peer-checked:text-on-accent peer-disabled:text-muted peer-disabled:line-through">
                {size}
              </bdi>{' '}
              {!samePrice && (
                <span className="relative text-small text-muted peer-checked:text-on-accent">
                  {priceText(format, price)}
                </span>
              )}{' '}
              {soldOut && <span className="sr-only">{t('soldOut')}</span>}
            </label>
            {/* As wide as the box above it, which it never makes wider, and clear of the frame of the keyboard around that. */}
            {fewLeft && (
              <p id={`few-left-${code}`} className="mt-1 w-0 min-w-full text-center text-small text-muted">
                {t('fewLeft')}
              </p>
            )}
          </div>
        ))}
      </div>
      {!allSoldOut && (
        <NextIntlClientProvider messages={{ AddToBag: ofButton, Refused }}>
          <AddToBag />
        </NextIntlClientProvider>
      )}
      {children && <div className="mt-4 border-t border-line">{children}</div>}
    </section>
  )
}
