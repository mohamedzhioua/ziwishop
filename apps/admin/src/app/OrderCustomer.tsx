import { Link } from '@tanstack/react-router'
import type { AdminOrder } from '@ziwishop/api-client'
import { useTranslations } from 'use-intl'
import { Fact } from './Fact'
import { languages } from './languages'
import { Phone } from './Phone'

/**
 * Who bought, and where the parcel goes. A buyer typed most of it, in any language: `bdi` closes each piece off, so that it turns
 * nothing around that stands beside it.
 */
export function OrderCustomer({ order: { id, address, country, language } }: { order: AdminOrder }) {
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
      {/* An order without an address belongs to nobody. */}
      {address && (
        <Link
          to="/customers/$id"
          params={{ id }}
          className="mt-2 inline-flex min-h-11 items-center text-sm underline underline-offset-4"
        >
          {t('Order.allOrders')}
        </Link>
      )}
    </section>
  )
}
