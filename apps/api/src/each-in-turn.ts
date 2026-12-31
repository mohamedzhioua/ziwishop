/** It is before every id that the database makes. */
const BEFORE_ALL = '00000000-0000-0000-0000-000000000000'

/**
 * Does the work for some ids after the others. `find` gives the next ones behind an id, in their order, and none at the end. What
 * fails does not keep the rest from being done: some that fail together are tried again, each alone. It throws the first error
 * only when all had their turn.
 */
export async function eachInTurn(
  find: (behind: string) => Promise<string[]>,
  work: (ids: string[]) => Promise<void>,
): Promise<void> {
  const failed: unknown[] = []
  let ids = await find(BEFORE_ALL)
  while (ids.length > 0) {
    try {
      await work(ids)
    } catch (error) {
      if (ids.length === 1) failed.push(error)
      else for (const id of ids) await work([id]).catch((error: unknown) => failed.push(error))
    }
    ids = await find(ids.at(-1)!)
  }
  if (failed.length > 0) throw failed[0]
}
