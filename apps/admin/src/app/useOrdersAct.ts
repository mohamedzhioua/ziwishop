import { useMutation } from '@tanstack/react-query'
import { useBlocker } from '@tanstack/react-router'
import type { OrdersActedOn } from '@ziwishop/api-client'
import { useEffect, useRef } from 'react'
import { isAnotherPage } from './isAnotherPage'
import { ordersAct, type OrdersToAct } from './ordersQuery'

/**
 * An act on one order or on several. Two presses send it once, and whoever leaves before the answer is held back: `leaving` is there
 * while they have to be asked.
 */
export function useOrdersAct(onAnswer?: (answer: OrdersActedOn) => void) {
  const act = useMutation(ordersAct)
  // True from the press on. `act` says so only at the next drawing, and a double click can be faster than that.
  const sending = useRef(false)
  // Whoever leaves now would not see what was refused. When the tab is closed, the browser asks in its own words.
  const leaving = useBlocker({ shouldBlockFn: isAnotherPage, disabled: !act.isPending, withResolver: true })
  const isAllDone = act.data?.refused.length === 0
  useEffect(() => {
    if (leaving.status !== 'blocked' || act.isPending) return
    if (isAllDone) leaving.proceed()
    else leaving.reset()
  }, [leaving, act.isPending, isAllDone])

  function send(what: OrdersToAct) {
    if (sending.current) return
    sending.current = true
    act.mutate(what, {
      onSuccess: onAnswer,
      onSettled: () => {
        sending.current = false
      },
    })
  }

  return { act, send, isAllDone, leaving: leaving.status === 'blocked' && act.isPending ? leaving : undefined }
}
