import type { Pool } from 'pg'
import { expect } from 'vitest'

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
  try {
    await other.query('BEGIN')
    await other.query(statement)
    const waiting = `SELECT pid FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`
    const answers: PromiseLike<Answer>[] = []
    for (const save of saves) {
      answers.push(save())
      await expect.poll(async () => (await pool.query(waiting)).rowCount, { timeout: 10_000 }).toBe(answers.length)
    }
    await other.query(end)
    return await Promise.all(answers)
  } finally {
    other.release(true)
  }
}
