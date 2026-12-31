'use client'

import type { Checkout, Money, Order, OrderLine } from '@ziwishop/api-client'
import { useFormatter, useTranslations } from 'next-intl'
import Image from 'next/image'
import type { ReactNode } from 'react'

import { Link } from '@/i18n/navigation'
import { languages, type Language } from '@/i18n/routing'
import { priceText } from '@/lib/price'

import { Cost, CostList } from './bag-costs'
import { textsOf } from './texts-of'

/** What is ordered, what all of it costs, and the rule for a return: everything that the buyer agrees to. */
export function CheckoutOrder({ bag, returnDays, returnFee }: Checkout) {
  const t = useTranslations('Checkout')
  const inBag = useTranslations('Bag')
  const format = useFormatter()
  const said = textsOf(bag)

  return (
    <section aria-labelledby="order">
      <h2 id="order" className="text-h3">
        {t('yours')}
      </h2>
      <ul className="mt-3 border-t border-line">
        {bag.lines.map(({ code, name, colour, size, picture, pieces, price }, at) => (
          <li key={code} className="grid grid-cols-[4rem_1fr] gap-x-4 border-b border-line py-3">
            <div className="aspect-4/5 bg-tile">
              {picture && (
                <Image
                  src={picture.path}
                  width={picture.width}
                  height={picture.height}
                  alt=""
                  sizes="4rem"
                  className="size-full object-cover"
                />
              )}
            </div>
            <div className="min-w-0 wrap-anywhere">
              <h3 className="font-text">{said(`/lines/${at}/name`, name)}</h3>
              <p className="text-muted">
                {said(`/lines/${at}/colour`, colour)} – <bdi>{size}</bdi>
              </p>
              <p className="flex flex-wrap justify-between gap-x-4">
                <span>{inBag('pieces', { count: pieces })}</span>
                {price && (
                  <span className="whitespace-nowrap">
                    {pieces === 1 ? priceText(format, price) : inBag('each', { price: priceText(format, price) })}
                  </span>
                )}
              </p>
            </div>
          </li>
        ))}
      </ul>
      <CostList bag={bag} />
      <ReturnRule days={returnDays} fee={returnFee} />
    </section>
  )
}

/** The rule for a return. Its days count from the arrival of the parcel. */
export function ReturnRule({ days, fee }: { days: number; fee: Money }) {
  const t = useTranslations('DeliveryAndReturns')
  const format = useFormatter()

  return (
    <>
      <h3 className="mt-4 border-t border-line pt-4 font-text font-semibold">{t('returns')}</h3>
      <p className="mt-1 text-pretty">
        {fee.amount === 0 ? t('returnFree', { days }) : t('returnFee', { days, fee: priceText(format, fee) })}
      </p>
    </>
  )
}

/**
 * What is in the total beside the pieces. The answer does not name it. It is not the delivery that this page showed before: when
 * another tab has bought the bag, the order is that one's.
 */
const deliveryOf = ({ lines, total }: Order) => ({
  ...total,
  amount: lines.reduce((left, { pieces, price }) => left - pieces * price.amount, total.amount),
})

/** The keyboard and the screen reader go on here: the button that was pressed is gone. */
export const takeFocus = (title: HTMLElement | null) => title?.focus()

/** The number of an order, large enough to be read out, with what is said about it. */
export function OrderNumber({ number, children }: { number: string; children: ReactNode }) {
  const t = useTranslations('Ordered')

  return (
    <div>
      <p className="text-muted">{t('number')}</p>
      <p className="text-h2">
        <bdi>{number}</bdi>
      </p>
      <p className="mt-1">{children}</p>
    </div>
  )
}

/** What was bought. `language`: that of the purchase, where it need not be the one of the page. */
export function OrderLines({ lines, language }: { lines: OrderLine[]; language?: Language }) {
  const inBag = useTranslations('Bag')
  const format = useFormatter()

  return (
    <ul className="border-t border-line">
      {lines.map(({ name, colour, size, pieces, price }, at) => (
        <li key={at} className="flex flex-wrap justify-between gap-x-4 border-b border-line py-2 wrap-anywhere">
          <span>
            <span {...(language && { lang: language, dir: languages[language].dir })}>
              {name} – {colour}
            </span>{' '}
            – <bdi>{size}</bdi>
          </span>
          <span className="whitespace-nowrap">
            {inBag('pieces', { count: pieces })} –{' '}
            {pieces === 1 ? priceText(format, price) : inBag('each', { price: priceText(format, price) })}
          </span>
        </li>
      ))}
    </ul>
  )
}

/**
 * What stands there after the purchase: the number, what comes next, and what was bought. Without `order` this bag was bought
 * before with another contact or address, and only its number is known. Nothing of the address is repeated.
 */
export function Ordered({ number, order }: { number: string; order?: Order }) {
  const t = useTranslations('Ordered')
  const inBag = useTranslations('Bag')
  const format = useFormatter()
  const delivery = order && deliveryOf(order)

  return (
    <div className="grid gap-5">
      <h1 ref={takeFocus} tabIndex={-1} className="mt-4 text-h2">
        {t(order ? 'title' : 'already')}
      </h1>
      {!order && <p>{t('alreadyAbout')}</p>}
      <OrderNumber number={number}>{t('keep')}</OrderNumber>
      <div>
        <h2 className="text-h3">{t('next')}</h2>
        <p className="mt-1">{t('nextAbout')}</p>
      </div>
      {order && delivery && (
        <div>
          <OrderLines lines={order.lines} />
          <dl className="mt-3">
            <Cost name={inBag('delivery')} cost={delivery.amount === 0 ? inBag('free') : priceText(format, delivery)} />
            <Cost name={inBag('total')} cost={priceText(format, order.total)} isTotal />
          </dl>
        </div>
      )}
      <p>
        {t.rich('follow', {
          link: (words) => (
            <Link href="/order" className="py-2.5 underline underline-offset-4 hover:text-accent">
              {words}
            </Link>
          ),
        })}
      </p>
      <p>
        <Link href="/" className="inline-block py-2.5 underline underline-offset-4 hover:text-accent">
          {t('goOn')}
        </Link>
      </p>
    </div>
  )
}
