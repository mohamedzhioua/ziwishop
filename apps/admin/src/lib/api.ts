import { createClient } from '@ziwishop/api-client'

/** The one connection to the API. Pass it as `client` to every call. */
export const api = createClient({
  baseUrl: import.meta.env.VITE_API_URL || 'http://127.0.0.1:3001',
  // An HTML page from another program on that address is an error, not an answer.
  parseAs: 'json',
})

const ANSWER_WITHIN_MS = 5_000
/** A file is on its way for longer, and the API works on it. */
export const FILE_WITHIN_MS = 60_000
/** The file with all products grows with the shop: 4,000 products are about 100 MB, and a slow line carries them too. */
export const DOWNLOAD_WITHIN_MS = 600_000
/** What the API takes. A bigger file is refused while it is still being sent, and then a browser says that no answer came. */
export const MOST_FILE_BYTES = 20 * 1024 * 1024
/** So many rows of a file with products are read. */
export const MOST_FILE_ROWS = 12_000

/** Ends a question that nobody needs any more, and one that takes too long. A save has no `signal`: it is always needed. */
export const answerWithin = (signal?: AbortSignal, milliseconds = ANSWER_WITHIN_MS) =>
  AbortSignal.any([AbortSignal.timeout(milliseconds), ...(signal ? [signal] : [])])
