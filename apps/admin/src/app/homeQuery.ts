import { queryOptions } from '@tanstack/react-query'
import { adminHomeNumbers, adminHomeTasks, type Country } from '@ziwishop/api-client'
import { answerWithin, api } from '../lib/api'
import { shopHere } from '../lib/shop'
import { asking } from './productQuery'

/** The countries whose numbers Home shows, in the order of its links. The first one is open at the start. */
export const countries = ['tn', 'fr', 'gb'] as const satisfies Country[]

// Forgotten when Home closes, so nobody comes back to a task that they have just done.
const fresh = { gcTime: 0, refetchInterval: 60_000, ...asking }

/** An API of another version can answer something else. Then this part "could not be loaded", and the rest of Home stands. */
function having<Answer extends object>(field: keyof Answer, answer: Answer) {
  if (!(field in answer)) throw new Error(`no ${String(field)} in the answer`)
  return answer
}

/** What waits for staff. */
export const tasksQuery = queryOptions({
  queryKey: ['home', 'tasks'],
  queryFn: async ({ signal }) => {
    const { data } = await adminHomeTasks({
      client: api,
      path: { shop: shopHere() },
      signal: answerWithin(signal),
      throwOnError: true,
    })
    return having('withoutRule', data)
  },
  ...fresh,
})

/** How a country sells: the last 30 days, and the 30 before. */
export const numbersQuery = (country: Country) =>
  queryOptions({
    queryKey: ['home', 'numbers', country],
    queryFn: async ({ signal }) => {
      const query = { country }
      const { data } = await adminHomeNumbers({
        client: api,
        path: { shop: shopHere() },
        query,
        signal: answerWithin(signal),
        throwOnError: true,
      })
      return having('before', data)
    },
    ...fresh,
  })
