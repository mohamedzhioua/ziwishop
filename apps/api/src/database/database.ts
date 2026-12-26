import { setTimeout as wait } from 'node:timers/promises'
import { Injectable, type OnApplicationShutdown } from '@nestjs/common'
import postgres from '@prisma/orm-postgres/runtime'
import { contractFromJson } from '@prisma/orm-postgres/static'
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

  // Not `onModuleDestroy`: that one runs while the last requests are still being answered.
  async onApplicationShutdown(): Promise<void> {
    await this.client.close()
  }
}
