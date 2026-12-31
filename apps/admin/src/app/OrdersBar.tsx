import type { ListedOrder } from '@ziwishop/api-client'
import { useState, type ComponentProps } from 'react'
import { useTranslations } from 'use-intl'
import { ActAnswer } from './ActAnswer'
import { CancelQuestion } from './CancelQuestion'
import { orderActs, type OrdersToAct } from './ordersQuery'

interface Props {
  act: ComponentProps<typeof ActAnswer>['act']
  list: ComponentProps<typeof ActAnswer>['shown']
  /** Which page of which tab this is. */
  place: string
  chosen: ListedOrder[]
  onAct: (what: OrdersToAct) => void
}

/**
 * The end of the list: what can be done to the orders that are chosen, and what became of it. It stays in sight on a long page. An
 * act is there when the API allows it for one of them. The others are sent too, and the answer says why not.
 */
export function OrdersBar({ act, list, place, chosen, onAct }: Props) {
  const isEmpty = chosen.length === 0 && act.status === 'idle' && !list.isRefetchError

  return (
    <div className={`sticky bottom-0 mt-4 max-w-3xl bg-page ${isEmpty ? '' : 'border-t border-line py-3'}`}>
      <ActAnswer act={act} shown={list} left={chosen.length} />
      {/* A question belongs to the page on which it was asked. */}
      <Acts key={place} chosen={chosen} isWorking={act.status === 'pending'} onAct={onAct} />
    </div>
  )
}

const button = 'min-h-11 rounded border border-line px-4 text-sm font-medium hover:bg-panel aria-disabled:opacity-60'

/** What can be done to those that are chosen, and the question before a cancel. */
function Acts({ chosen, isWorking, onAct }: Pick<Props, 'chosen' | 'onAct'> & { isWorking: boolean }) {
  const t = useTranslations('Orders')
  /** The orders that the question is about. The list may be read again while it is open. */
  const [asking, setAsking] = useState<ListedOrder[]>()
  const count = chosen.length

  return (
    <>
      {count > 0 && (
        <>
          <p className="text-sm">{t('chosen', { count })}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {orderActs
              .filter((act) => chosen.some((order) => order.acts.includes(act)))
              .map((act) => (
                <button
                  key={act}
                  type="button"
                  aria-disabled={isWorking}
                  onClick={() => {
                    if (isWorking) return
                    if (act === 'cancel') setAsking(chosen)
                    else onAct({ act, orders: chosen })
                  }}
                  className={button}
                >
                  {t(`act.${act}`, { count })}
                </button>
              ))}
          </div>
        </>
      )}
      {asking && (
        <CancelQuestion
          count={asking.length}
          onClose={(reason) => {
            setAsking(undefined)
            if (reason) onAct({ act: 'cancel', reason, orders: asking })
          }}
        />
      )}
    </>
  )
}
