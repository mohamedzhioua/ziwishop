import { queryOptions } from '@tanstack/react-query'
import { adminFactsList, type Choice } from '@ziwishop/api-client'
import { answerWithin, api } from '../lib/api'
import { shopHere } from '../lib/shop'
import type { Language } from './languages'

/** The fibres and the countries that staff choose from. Their names come from the API: browsers call countries differently. */
export const factsQuery = queryOptions({
  queryKey: ['facts'],
  queryFn: async ({ signal }) => {
    const { data } = await adminFactsList({
      client: api,
      path: { shop: shopHere() },
      signal: answerWithin(signal),
      throwOnError: true,
    })
    return data
  },
  // They only change with a new version of the API.
  staleTime: Infinity,
  // Say at once what is true now; the person can try again.
  retry: false,
  // The API may run on this machine, so ask even when the browser is offline.
  networkMode: 'always',
})

/** The choices by their names in the language of the reader, in its alphabet. */
export function inWordsOf(reader: Language, choices: Choice[]): { value: string; label: string }[] {
  const { compare } = new Intl.Collator(reader)
  return choices
    .map(({ code, names }) => ({ value: code, label: names.find(({ language }) => language === reader)!.name }))
    .toSorted((one, other) => compare(one.label, other.label))
}
