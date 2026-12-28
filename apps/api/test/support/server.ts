import { Client } from 'pg'

// The database of `compose.yaml`, and the same one beside the check on GitHub. It is no setting, so nobody can point the
// tests at a database that holds something.
export const SERVER = '127.0.0.1:5435'

export const addressOf = (database: string) => `postgresql://ziwi:ziwi@${SERVER}/${database}`

/** Runs one statement in a database. Without a name: on the server itself, beside the databases of the tests. */
export async function onServer(statement: string, database = 'postgres'): Promise<void> {
  const client = new Client({ connectionString: addressOf(database), connectionTimeoutMillis: 5_000 })
  try {
    await client.connect()
    await client.query(statement)
  } finally {
    await client.end()
  }
}
