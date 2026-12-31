import { useQuery } from '@tanstack/react-query'
import type { Customer } from '@ziwishop/api-client'
import { useFormatter, useTranslations } from 'use-intl'
import { priceText } from '../lib/price'
import { isUnknown } from '../lib/wrongFields'
import { customerQuery } from './customersQuery'
import { Fact } from './Fact'
import { FormPage } from './FormPage'
import { List } from './List'
import { Moment } from './Moment'
import { PastOrders } from './PastOrders'
import { Phone } from './Phone'
import { UnknownPage } from './UnknownPage'

const panel = 'rounded border border-line bg-panel p-4'

/**
 * One customer: how to reach them, what they bought in each country, and every order. `id` is that of any of their orders, so no
 * name and no e-mail address stands in the address of this page.
 */
export function CustomerPage({ id, page }: { id: string; page?: number }) {
  const t = useTranslations()
  // Who they are is on every page of their orders. The first one also has the newest order, whose country their phone number has.
  const asked = useQuery(customerQuery(id))
  const orders = useQuery({ ...customerQuery(id, page), select: ({ pastOrders }) => pastOrders })
  const customer = asked.data
  if (!customer && isUnknown(asked.error)) return <UnknownPage />

  return (
    <FormPage
      back={{ to: '/customers', name: t('Menu.customers') }}
      title={customer ? <bdi>{customer.name}</bdi> : t('Orders.customer')}
      asked={[asked]}
      queryKey={customerQuery(id).queryKey}
      failed={t('Page.failed')}
    >
      {() =>
        customer && (
          <>
            <div className="mt-4 grid max-w-3xl gap-4 md:grid-cols-2 md:items-start">
              <Contact customer={customer} />
              <Bought customer={customer} />
            </div>
            <h2 id="past-orders" className="mt-6 text-lg font-semibold">
              {t('Customers.past')}
            </h2>
            <List
              list={orders}
              to="/customers/$id"
              empty={orders.data?.orders.length === 0 ? t('Orders.empty') : undefined}
            >
              {(answer) => <PastOrders orders={answer.orders} />}
            </List>
          </>
        )
      }
    </FormPage>
  )
}

/** A buyer typed all of it, in any language: `bdi` closes each piece off. */
function Contact({ customer: { email, phone, pastOrders, lastOrderedAt } }: { customer: Customer }) {
  const t = useTranslations('Order')
  const [newest] = pastOrders.orders

  return (
    <section aria-labelledby="customer-contact" className={panel}>
      <h2 id="customer-contact" className="font-semibold">
        {t('contact')}
      </h2>
      <dl className="mt-2 grid gap-y-3 text-sm wrap-anywhere">
        <Fact name={t('email')}>
          <bdi>{email}</bdi>
        </Fact>
        <Fact name={t('phone')}>
          {phone === null ? (
            <span className="text-ink-soft">{t('noPhone')}</span>
          ) : (
            <Phone number={phone} country={newest!.country} />
          )}
        </Fact>
        <Fact name={t('lastOrdered')}>
          <Moment at={lastOrderedAt} />
        </Fact>
      </dl>
    </section>
  )
}

/** A line for each country and currency. There is no sum of them. */
function Bought({ customer: { bought, cancelled } }: { customer: Customer }) {
  const t = useTranslations()
  const format = useFormatter()

  return (
    <section aria-labelledby="customer-bought" className={panel}>
      <h2 id="customer-bought" className="font-semibold">
        {t('Customers.bought')}
      </h2>
      {bought.length === 0 ? (
        <p className="mt-2 text-sm">{t('Customers.allCancelled')}</p>
      ) : (
        <ul aria-labelledby="customer-bought" className="mt-2 text-sm">
          {bought.map(({ country, orders, total }) => (
            <li
              key={country + total.currency}
              className="flex flex-wrap items-baseline gap-x-3 border-line py-2 not-first:border-t"
            >
              <span>{t(`Country.${country}`)}</span>{' '}
              <span className="text-ink-soft">{t('Customers.orders', { count: orders })}</span>{' '}
              <span className="ms-auto font-medium whitespace-nowrap tabular-nums">{priceText(format, total)}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-sm text-ink-soft">
        {bought.length > 0 && t('Customers.counts')}{' '}
        {cancelled > 0 && t('Customers.cancelledBeside', { count: cancelled })}
      </p>
    </section>
  )
}
