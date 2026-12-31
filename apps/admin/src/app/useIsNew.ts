import { useEffect, useState } from 'react'

/**
 * How long no press counts after the buttons have changed, in milliseconds. The slowest double click that Windows can be set to
 * takes 900, and somebody who was about to press sees within that time that another button stands there.
 */
const SETTLES = 1000

/**
 * True for a moment after `buttons` have changed under the finger, from the first drawing on. A press then would be meant for the
 * button that stood there before. `byHand` changes whenever somebody changes them on purpose, such as by choosing another order.
 * That is no surprise to them, so nothing rests, and a rest that is on ends.
 */
export function useIsNew(buttons: string, byHand = 0) {
  const [last, setLast] = useState({ buttons, byHand })
  const [isNew, setIsNew] = useState(false)
  if (last.buttons !== buttons || last.byHand !== byHand) {
    setLast({ buttons, byHand })
    setIsNew(last.byHand === byHand)
  }
  useEffect(() => {
    if (!isNew) return
    const timer = setTimeout(() => setIsNew(false), SETTLES)
    return () => clearTimeout(timer)
  }, [isNew, buttons])
  return isNew
}
