import type { Pool } from 'pg'
import { expect, vi } from 'vitest'
import { Database } from '../../src/database/database.js'

const WAITING = `SELECT pid FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`

/** Longer than any of these tests. */
const LONG = 60_000

/**
 * On a busy computer it takes a while until saves stand in line, longer than a save waits. So the saves that begin while
 * `work` runs have time enough. That a save gives up is the test `long-waits`.
 */
export async function withoutHurry<Result>(work: () => Promise<Result>): Promise<Result> {
  const { value: save } = Object.getOwnPropertyDescriptor(Database.prototype, 'save') as { value: Database['save'] }
  const slowly = vi.spyOn(Database.prototype, 'save')
  slowly.mockImplementation(function (this: Database, field, work, level, limits) {
    return save.call(this, field, work, level, { ...limits, waits: LONG, takes: LONG })
  })
  try {
    return await work()
  } finally {
    slowly.mockRestore()
  }
}

/**
 * Lets saves meet. Another connection runs `statement`, and ends only when each of the saves waits for it: sent at once, they
 * would not always meet. They stand in line in this order, and so do their answers. After a `ROLLBACK` nothing stays of the
 * statement.
 */
export async function savesDuring<Answer>(
  pool: Pool,
  statement: string,
  saves: (() => PromiseLike<Answer>)[],
  end: 'COMMIT' | 'ROLLBACK' = 'COMMIT',
): Promise<Answer[]> {
  const other = await pool.connect()
  return await withoutHurry(async () => {
    await other.query('BEGIN')
    await other.query(statement)
    const answers: PromiseLike<Answer>[] = []
    for (const save of saves) {
      answers.push(save())
      await expect.poll(async () => (await pool.query(WAITING)).rowCount, { timeout: 10_000 }).toBe(answers.length)
    }
    await other.query(end)
    return await Promise.all(answers)
  }).finally(() => other.release(true))
}

/** Runs `work` while `save` waits for what `statement` holds. Then it lets go, and nothing stays of the statement. */
export async function whileItWaits<Answer>(
  pool: Pool,
  statement: string,
  save: () => PromiseLike<Answer>,
  work: () => Promise<void>,
): Promise<Answer> {
  const other = await pool.connect()
  return await withoutHurry(async () => {
    await other.query('BEGIN')
    await other.query(statement)
    const answer = save()
    await expect.poll(async () => (await pool.query(WAITING)).rowCount, { timeout: 10_000 }).toBe(1)
    await work()
    await other.query('ROLLBACK')
    return await answer
  }).finally(() => other.release(true))
}
