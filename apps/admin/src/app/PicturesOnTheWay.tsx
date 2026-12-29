import { useMutationState, useQueryClient } from '@tanstack/react-query'
import { useBlocker } from '@tanstack/react-router'
import { useEffect } from 'react'
import { isAnotherPage } from './isAnotherPage'
import { LeaveQuestion } from './LeaveQuestion'
import { sendNoMore, sentFiles } from './picturesQuery'

/** Asks whoever leaves the page of a product while its pictures are on their way, in whatever colour. */
export function PicturesOnTheWay({ productId }: { productId: string }) {
  const client = useQueryClient()
  const files = useMutationState({
    filters: { mutationKey: sentFiles(productId) },
    select: ({ state }) => state.status,
  })
  const areSent = files.includes('pending')
  const isRefused = files.includes('error')
  // At a new load, or when the tab is closed, the browser asks in its own words.
  const leaving = useBlocker({ shouldBlockFn: isAnotherPage, disabled: !areSent, withResolver: true })

  // Once the last one is there, nothing is lost and there is nothing to ask. A file that was refused has to be seen first.
  useEffect(() => {
    if (leaving.status !== 'blocked' || areSent) return
    if (isRefused) leaving.reset()
    else leaving.proceed()
  }, [leaving, areSent, isRefused])
  useEffect(() => () => sendNoMore(client, productId), [client, productId])

  return (
    leaving.status === 'blocked' &&
    areSent && <LeaveQuestion asks="questionPictures" onStay={leaving.reset} onLeave={leaving.proceed} />
  )
}
