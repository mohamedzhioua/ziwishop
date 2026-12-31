import type { AdminOrder, Country } from '@ziwishop/api-client'
import type { ReactNode } from 'react'
import { useTranslations } from 'use-intl'
import { callAddress } from '../lib/phone'
import { languages } from './languages'

/**
 * Who bought, and where the parcel goes. A buyer typed most of it, in any language: `bdi` closes each piece off, so that it turns
 * nothing around that stands beside it.
 */
export function OrderCustomer({ order: { address, country, language } }: { order: AdminOrder }) {
  const t = useTranslations()

  return (
    <section aria-labelledby="order-customer" className="rounded border border-line bg-panel p-4 xl:row-span-2">
      <h2 id="order-customer" className="font-semibold">
        {t('Orders.customer')}
      </h2>{' '}
      {!address && <p className="mt-2 text-sm text-ink-soft">{t('Order.noAddress')}</p>}
      <dl className="mt-2 grid gap-y-3 text-sm wrap-anywhere">
        {address && (
          <>
            <Fact name={t('Order.name')}>
              <bdi>{address.name}</bdi>
            </Fact>
            <Fact name={t('Order.phone')}>
              {address.phone === null ? (
                <span className="text-ink-soft">{t('Order.noPhone')}</span>
              ) : (
                <Phone number={address.phone} country={country} />
              )}
            </Fact>
            <Fact name={t('Order.email')}>
              <bdi>{address.email}</bdi>
            </Fact>
          </>
        )}
        <Fact name={t(address ? 'Order.address' : 'Order.country')}>
          {address && (
            <>
              {/* A block around each: `bdi` as a line would stand at the side where its own language begins. */}
              <span className="block">
                <bdi>{address.addressLine1}</bdi>
              </span>{' '}
              {address.addressLine2 !== null && (
                <span className="block">
                  <bdi>{address.addressLine2}</bdi>
                </span>
              )}{' '}
              <span className="block">
                {address.postcode !== null && <bdi>{address.postcode}</bdi>} <bdi>{address.town}</bdi>
              </span>{' '}
            </>
          )}
          <span className="block">{t(`Country.${country}`)}</span>
        </Fact>
        <Fact name={t('Order.language')}>
          <span lang={language}>{languages[language].name}</span>
        </Fact>
      </dl>
    </section>
  )
}

const Fact = ({ name, children }: { name: string; children: ReactNode }) => (
  <div>
    <dt className="text-ink-soft">{name}</dt> <dd>{children}</dd>
  </div>
)

/** A press on it calls. It is always read from left to right. */
function Phone({ number, country }: { number: string; country: Country }) {
  const address = callAddress(number, country)
  const shown = <bdi dir="ltr">{number}</bdi>
  if (address === undefined) return shown

  return (
    <a
      href={address}
      className="-my-2 flex min-h-11 w-fit items-center text-base font-medium underline underline-offset-4"
    >
      {shown}
    </a>
  )
}
