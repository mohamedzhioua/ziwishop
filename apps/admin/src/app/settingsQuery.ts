import { mutationOptions, queryOptions } from '@tanstack/react-query'
import { adminCountriesList, adminCountriesSave, type Country, type Money } from '@ziwishop/api-client'
import type { AdminCountriesSaveData, CountrySettings } from '@ziwishop/api-client'
import { answerWithin, api } from '../lib/api'
import { shopHere } from '../lib/shop'

type Body = AdminCountriesSaveData['body']
type Currency = CountrySettings['currency']

/** An amount as somebody typed it. Null: nothing stands there, or what stands there is no amount. */
export interface TypedCost {
  currency: Currency
  amount: number | null
  typed?: string
}

/** What a country asks, as its form holds it. */
export interface TypedRule {
  version: number | null
  delivery: TypedCost
  /** Empty while no delivery is ever free. */
  freeFrom: TypedCost
  isNeverFree: boolean
  returnDays: number | null
  /** What somebody wrote, as long as it is no whole number. */
  typedDays?: string
  returnFee: TypedCost
}

/** What the API says of a country, for its form. Before the first save every field is empty, and nothing is chosen. */
export function typedRule({ version, currency, rule }: CountrySettings): TypedRule {
  const cost = (money?: Money | null) => ({ currency, amount: money?.amount ?? null })
  return {
    version,
    delivery: cost(rule?.delivery),
    freeFrom: cost(rule?.freeFrom),
    isNeverFree: rule !== null && rule.freeFrom === null,
    returnDays: rule?.returnDays ?? null,
    returnFee: cost(rule?.returnFee),
  }
}

export const settingsQuery = queryOptions({
  queryKey: ['settings'],
  queryFn: async ({ signal }) => {
    const { data } = await adminCountriesList({
      client: api,
      path: { shop: shopHere() },
      signal: answerWithin(signal),
      throwOnError: true,
    })
    return data
  },
  // Say at once what is true now; the person can try again.
  retry: false,
  // The API may run on this machine, so ask even when the browser is offline.
  networkMode: 'always',
})

/**
 * What is no amount goes out as -1, never as 0: that would mean "nothing". The API refuses it, and names it with everything
 * else that is wrong.
 */
const sentCost = ({ currency, amount }: TypedCost): Body['delivery'] => ({ currency, amount: amount ?? -1 })

/** Saves what one country asks. The others stay as they are. */
export const settingsSave = (country: Country) =>
  mutationOptions({
    mutationFn: async ({ version, delivery, freeFrom, isNeverFree, returnDays, returnFee }: TypedRule) => {
      const body: Body = {
        version,
        delivery: sentCost(delivery),
        freeFrom: isNeverFree ? null : sentCost(freeFrom),
        // The API refuses 0 days in the same way.
        returnDays: returnDays ?? 0,
        returnFee: sentCost(returnFee),
      }
      const { data } = await adminCountriesSave({
        client: api,
        path: { shop: shopHere(), country },
        body,
        signal: answerWithin(),
        throwOnError: true,
      })
      return data
    },
    onSuccess: (kept, _sent, _result, { client }) => {
      client.setQueryData(
        settingsQuery.queryKey,
        (all) => all && { countries: all.countries.map((one) => (one.country === country ? kept : one)) },
      )
      // An answer from before the save may still be on its way, and another country may wait for it. So it is asked again.
      void client.invalidateQueries({ queryKey: settingsQuery.queryKey })
    },
    networkMode: 'always',
  })
