import { Link } from '@tanstack/react-router'
import type { ListedCustomer } from '@ziwishop/api-client'
import { useFormatter, useTranslations } from 'use-intl'
import { priceText } from '../lib/price'

/** As wide as a phone, the cells of a customer stand under each other, as in the list of orders. It is one table all the same. */
const wide = '@2xl:table-row'
const cell = '@2xl:px-3 @2xl:py-2'
const head = `${cell} text-start font-medium`

/** The customers of one page. Each sum is of one country: two of them are never added. */
export function CustomersTable({ customers }: { customers: ListedCustomer[] }) {
  const t = useTranslations()
  const format = useFormatter()

  return (
    <div className="@container rounded border border-line bg-panel">
      <table aria-labelledby="customers" className="block w-full @2xl:table">
        <thead className="block text-ink-soft @2xl:table-header-group">
          <tr className={`flex flex-wrap gap-x-4 px-3 py-2 ${wide}`}>
            <th scope="col" className={head}>
              {t('Orders.customer')}
            </th>
            <th scope="col" className={head}>
              {t('Customers.last')}
            </th>
            <th scope="col" className={head}>
              {t('Menu.orders')}
            </th>
            <th scope="col" className={`${head} ms-auto @2xl:text-end`}>
              {t('Customers.bought')}
            </th>
          </tr>
        </thead>
        <tbody className="block @2xl:table-row-group @2xl:align-top">
          {customers.map(({ id, name, email, lastOrderedAt, orders, cancelled, bought }) => (
            <tr key={id} className={`grid grid-cols-[1fr_auto] gap-x-3 border-t border-line px-3 py-2 ${wide}`}>
              <th scope="row" className={`${cell} text-start font-normal wrap-anywhere`}>
                <Link
                  to="/customers/$id"
                  params={{ id }}
                  className="-my-3 inline-block py-3 font-medium underline underline-offset-4"
                >
                  <bdi>{name}</bdi>
                </Link>{' '}
                <span className="block text-ink-soft">
                  <bdi>{email}</bdi>
                </span>
              </th>
              <td className={`${cell} text-end whitespace-nowrap text-ink-soft @2xl:text-start`}>
                {format.dateTime(new Date(lastOrderedAt), { dateStyle: 'medium', numberingSystem: 'latn' })}
              </td>
              <td className={`${cell} whitespace-nowrap`}>
                {t('Customers.orders', { count: orders })}
                {cancelled > 0 && (
                  <>
                    {' '}
                    <span className="block text-ink-soft">{t('Customers.cancelled', { count: cancelled })}</span>
                  </>
                )}
              </td>
              <td className={`${cell} text-end`}>
                {bought.length === 0 && <span className="text-ink-soft">{t('Customers.nothing')}</span>}
                {bought.map(({ country, total }) => (
                  <span key={country + total.currency} className="block">
                    <span className="text-ink-soft">{t(`Country.${country}`)}</span>{' '}
                    <span className="whitespace-nowrap tabular-nums">{priceText(format, total)}</span>{' '}
                  </span>
                ))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
