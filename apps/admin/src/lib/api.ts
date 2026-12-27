import { createClient } from '@ziwishop/api-client'

/** The one connection to the API. Pass it as `client` to every call. */
export const api = createClient({
  baseUrl: import.meta.env.VITE_API_URL || 'http://127.0.0.1:3001',
  // An HTML page from another program on that address is an error, not an answer.
  parseAs: 'json',
})

const ANSWER_WITHIN_MS = 5_000

/** Ends a question that nobody needs any more, and one that takes too long. A save has no `signal`: it is always needed. */
export const answerWithin = (signal?: AbortSignal) =>
  AbortSignal.any([AbortSignal.timeout(ANSWER_WITHIN_MS), ...(signal ? [signal] : [])])
