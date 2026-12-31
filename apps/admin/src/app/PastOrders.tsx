import type { ListedOrder } from '@ziwishop/api-client'
import { useTranslations } from 'use-intl'
import { OrderNumber, OrderStates, OrderTotal } from './OrderCells'

const wide = '@xl:table-row'
const cell = '@xl:px-3 @xl:py-2'
/** What a cell says stands side by side on a phone, and on a wide screen each on a line of its own. */
const parts = 'flex flex-wrap gap-x-3 @xl:table-cell *:@xl:block'
const head = `${cell} text-start font-medium`

/** The orders of one customer, as the list of orders shows them. Without boxes: what can be done stands on the page of each. */
export function PastOrders({ orders }: { orders: ListedOrder[] }) {
  const t = useTranslations()

  return (
    <div className="@container rounded border border-line bg-panel">
      <table aria-labelledby="past-orders" className="block w-full @xl:table">
        <thead className="block text-ink-soft @xl:table-header-group">
          <tr className={`flex gap-x-4 px-3 py-2 ${wide}`}>
            <th scope="col" className={head}>
              {t('Orders.order')}
            </th>
            <th scope="col" className={head}>
              {t('Order.country')}
            </th>
            <th scope="col" className={head}>
              {t('Orders.state')}
            </th>
            <th scope="col" className={`${head} ms-auto @xl:text-end`}>
              {t('Orders.total')}
            </th>
          </tr>
        </thead>
        <tbody className="block @xl:table-row-group @xl:align-top">
          {orders.map((order) => (
            <tr key={order.id} className={`grid grid-cols-[1fr_auto] gap-x-3 border-t border-line px-3 py-2 ${wide}`}>
              <th scope="row" className={`${cell} ${parts} text-start font-normal`}>
                <OrderNumber order={order} />
              </th>
              <td className={`${cell} text-end text-ink-soft @xl:text-start`}>{t(`Country.${order.country}`)}</td>
              <td className={`${cell} ${parts}`}>
                <OrderStates order={order} />
              </td>
              <td className={`${cell} text-end tabular-nums`}>
                <OrderTotal order={order} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
