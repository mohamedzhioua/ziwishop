import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'use-intl'
import { isUnknown } from '../lib/wrongFields'
import { FormPage } from './FormPage'
import { Moment } from './Moment'
import { OrderActs } from './OrderActs'
import { OrderBought } from './OrderBought'
import { OrderCustomer } from './OrderCustomer'
import { OrderHistory } from './OrderHistory'
import { OrderNotes } from './OrderNotes'
import { orderQuery } from './orderQuery'
import { UnknownPage } from './UnknownPage'

/**
 * The page of one order: where it stands and what comes next, who bought it and where it goes, what was bought, and what happened.
 * On a phone in this order, because whoever calls needs the first two. It shows what the API says, and works nothing out.
 */
export function OrderPage({ id }: { id: string }) {
  const t = useTranslations()
  const asked = useQuery(orderQuery(id))
  const order = asked.data
  if (!order && isUnknown(asked.error)) return <UnknownPage />

  return (
    <FormPage
      back={{ to: '/orders', name: t('Menu.orders') }}
      // The two unseen signs keep the number as it is: in Arabic one of digits alone would turn around.
      title={order ? t('Order.numbered', { number: `\u2066${order.number}\u2069` }) : t('Order.title')}
      asked={[asked]}
      queryKey={orderQuery(id).queryKey}
      failed={t('Page.failed')}
    >
      {() =>
        order && (
          <>
            <p className="text-ink-soft">
              <Moment at={order.orderedAt} />
            </p>
            <div className="mt-4 grid max-w-2xl gap-4 xl:max-w-248 xl:grid-cols-[minmax(0,1fr)_20rem] xl:grid-rows-[auto_1fr] xl:items-start">
              <OrderActs order={order} shown={asked} />
              <OrderCustomer order={order} />
              <div className="grid min-w-0 gap-4">
                <OrderBought order={order} />
                <OrderNotes order={order} />
                <OrderHistory order={order} />
              </div>
            </div>
          </>
        )
      }
    </FormPage>
  )
}
