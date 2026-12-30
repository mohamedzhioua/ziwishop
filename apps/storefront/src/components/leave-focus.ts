import { useCallback } from 'react'

/**
 * The `ref` for a part of a page that can go away while the keyboard is on it. Then the keyboard goes on to the element with
 * this id, and not back to the top of the page.
 */
export const useLeaveFocusTo = (id: string) =>
  useCallback(
    (part: HTMLElement | null) => () => {
      if (part?.contains(document.activeElement)) document.getElementById(id)?.focus()
    },
    [id],
  )
