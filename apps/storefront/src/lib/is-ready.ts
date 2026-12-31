import { useSyncExternalStore } from 'react'

const never = () => () => {}

/** Whether the script of the page is there. Until then a press would do nothing. */
export const useIsReady = () =>
  useSyncExternalStore(
    never,
    () => true,
    () => false,
  )
