import { Client } from 'pg'
import { vi } from 'vitest'

/**
 * How many questions the API asks the database while `work` runs, but for those that say for which shop the others are: nobody
 * waits for them. The test itself asks none meanwhile.
 */
export async function questionsOf(work: () => PromiseLike<unknown>): Promise<number> {
  const asked = vi.spyOn(Client.prototype, 'query')
  try {
    await work()
    return asked.mock.calls.filter(([question]) => !JSON.stringify(question).includes('app.shop')).length
  } finally {
    asked.mockRestore()
  }
}
