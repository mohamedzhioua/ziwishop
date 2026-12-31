import type { Country } from '@ziwishop/api-client'
import { callAddress } from '../lib/phone'

/** The phone number of a buyer. A press on it calls. It is always read from left to right. */
export function Phone({ number, country }: { number: string; country: Country }) {
  const address = callAddress(number, country)
  const shown = <bdi dir="ltr">{number}</bdi>
  if (address === undefined) return shown

  return (
    <a
      href={address}
      className="-my-2 flex min-h-11 w-fit items-center text-base font-medium underline underline-offset-4"
    >
      {shown}
    </a>
  )
}
