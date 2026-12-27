import { setTimeout as wait } from 'node:timers/promises'
import { Injectable, type OnApplicationShutdown } from '@nestjs/common'
import { SqlQueryError } from '@prisma/orm-family-sql/errors'
import postgres from '@prisma/orm-postgres/runtime'
import { contractFromJson } from '@prisma/orm-postgres/static'
import { Refusal } from '../problem-details.js'
import type { Contract } from './contract.js'
import contractJson from './contract.json' with { type: 'json' }

const PATIENCE = 5_000

const connectTo = (url: string) =>
  postgres({
    contract: contractFromJson<Contract>(contractJson),
    url,
    // Without a limit, an address that swallows every packet keeps a request waiting for minutes.
    poolOptions: { connectionTimeoutMillis: PATIENCE },
  })

type Client = ReturnType<typeof connectTo>
/** What `client.transaction()` hands out. Who gets one sends every query through it. */
export type Transaction = Parameters<Parameters<Client['transaction']>[0]>[0]

/** Why PostgreSQL refuses one of two that meet: a double, something it read has changed, or both wait for each other. */
const COLLISIONS = ['23505', '40001', '40P01']

function isCollision(error: unknown): boolean {
  if (SqlQueryError.is(error)) return COLLISIONS.includes(error.sqlState ?? '')
  // When a transaction is refused only at its end, Prisma puts that error inside one of its own.
  return error instanceof Error && isCollision(error.cause)
}

/** The one way to the database. It connects at the first query, so the API starts without a database. */
@Injectable()
export class Database implements OnApplicationShutdown {
  readonly client: Client

  constructor(url: string) {
    this.client = connectTo(url)
  }

  /** Asks the database for nothing but an answer. Rejects when none comes within five seconds. */
  async ping(): Promise<void> {
    const answer = this.client.query(this.client.raw.sql`SELECT 1 AS one`.returnsRow({ one: 'pg/int4@1' }).build())
    // A database that took the connection and then hangs never says no. Prisma's own `signal` does not end that wait.
    const tooLate = wait(PATIENCE, null, { ref: false }).then(() => {
      throw new Error('no answer in time')
    })
    await Promise.race([answer, tooLate])
  }

  /**
   * One save, in one transaction. When it meets another one and PostgreSQL refuses it, nothing of it is kept. All of
   * `work` is then done again and sees what the other save wrote. After the third time `field`, the whole thing, has
   * changed (decision 0029). So `work` does nothing but ask the database: only that is undone.
   *
   * What has one version as a whole needs no more than the usual level: raising it takes the row, and another save of it
   * waits. A rule about a whole list, such as the sizes, asks for `Serializable`: what it read must still be so when the
   * save is kept.
   */
  async save<Result>(
    field: string,
    work: (tx: Transaction) => Promise<Result>,
    isolationLevel: 'ReadCommitted' | 'Serializable' = 'ReadCommitted',
  ): Promise<Result> {
    for (let times = 0; times < 3; times += 1) {
      try {
        return await this.client.transaction(work, { isolationLevel })
      } catch (error) {
        if (!isCollision(error)) throw error
      }
    }
    throw new Refusal([{ field, code: 'changed' }])
  }

  // Not `onModuleDestroy`: that one runs while the last requests are still being answered.
  async onApplicationShutdown(): Promise<void> {
    await this.client.close()
  }
}
