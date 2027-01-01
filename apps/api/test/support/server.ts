import { Client } from 'pg'

// The database of `compose.yaml`, and the same one beside the check on GitHub. It is no setting, so nobody can point the
// tests at a database that holds something.
export const SERVER = '127.0.0.1:5435'

/** As the owner of the tables. It may pass over the rule, so a test that reads with it sees all shops. */
export const addressOf = (database: string) => `postgresql://ziwi:ziwi@${SERVER}/${database}`
/** As the API: this user sees only the shop that it works for (docs/adr/0037). `database:migrate` made it. */
export const appAddressOf = (database: string) => `postgresql://ziwi_app:ziwi_app@${SERVER}/${database}`

/**
 * The one place where the tests name a shop for what they write by hand as the owner: in this database every connection of the
 * owner that begins from now on works for ZIWI. PostgreSQL forgets it together with the database, and no copy has it.
 */
export const ownerWorksForZiwi = (database: string) =>
  onServer(
    `DO $$ BEGIN EXECUTE format('ALTER ROLE ziwi IN DATABASE %I SET app.shop = %L', current_database(),
       (SELECT id FROM shop WHERE address = 'ziwi')); END $$`,
    database,
  )

/** Runs one statement in a database, and gives back its rows. Without a name: on the server itself, beside the databases of the tests. */
export async function onServer(statement: string, database = 'postgres'): Promise<Record<string, unknown>[]> {
  const client = new Client({ connectionString: addressOf(database), connectionTimeoutMillis: 5_000 })
  try {
    await client.connect()
    return (await client.query<Record<string, unknown>>(statement)).rows
  } finally {
    await client.end()
  }
}
