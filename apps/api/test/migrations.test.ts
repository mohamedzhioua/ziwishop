import { randomBytes } from 'node:crypto'
import { Client, Pool } from 'pg'
import { getConstructionPlans } from 'pg-boss'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { migrate as migrateAll } from './support/migrate.js'
import { prisma } from './support/prisma.js'
import { addressOf, onServer, SERVER } from './support/server.js'

// Every other database of the tests is empty when the migrations run. This one has products by then.
describe('a migration that fills in values', { tags: ['database'] }, () => {
  const name = `ziwi_test_${randomBytes(6).toString('hex')}`
  const pool = new Pool({ connectionString: addressOf(name) })
  const migrate = (...to: string[]) => prisma('db', 'migrate', '--db', addressOf(name), ...to)

  beforeAll(() => onServer(`CREATE DATABASE ${name}`), 180_000)
  afterAll(async () => {
    await pool.end()
    await onServer(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`)
  }, 180_000)

  // Prisma's tool runs twice. That takes some seconds, and on a busy computer a minute.
  it(
    'shows the products that the shop showed before there was "Show", and hides the others',
    { timeout: 180_000 },
    async () => {
      await migrate('--to', '20261227T1652_add_size_version')
      const add = async (address: string | null) => {
        const { rows } = await pool.query<{ id: string }>('INSERT INTO product DEFAULT VALUES RETURNING id')
        await pool.query('INSERT INTO colour (product_id, address) VALUES ($1, $2)', [rows[0]!.id, address])
        return rows[0]!.id
      }
      const inShop = await add('cape-navy')
      const notYet = await add(null)
      await migrate()

      const { rows } = await pool.query('SELECT id, is_shown, first_shown_at FROM product ORDER BY id')
      expect(rows).toEqual([
        { id: inShop, is_shown: true, first_shown_at: new Date('2026-12-27T00:00:00Z') },
        { id: notYet, is_shown: false, first_shown_at: null },
      ])
    },
  )
})

// Two tools change this database. Each must leave alone what it does not know (docs/adr/0035).
describe('database:migrate', { tags: ['database'] }, () => {
  const name = `ziwi_test_${randomBytes(6).toString('hex')}`
  const pool = new Pool({ connectionString: addressOf(name) })
  /** Every column of the tables of one schema, and every index: what a migration could change. */
  const shapeOf = async (schema: string) => {
    const columns = `SELECT table_name, column_name, data_type, is_nullable, column_default
      FROM information_schema.columns WHERE table_schema = $1 ORDER BY 1, 2`
    const indexes = 'SELECT indexdef FROM pg_indexes WHERE schemaname = $1 ORDER BY 1'
    const [ofTables, ofIndexes] = await Promise.all([columns, indexes].map((ask) => pool.query<object>(ask, [schema])))
    return [...ofTables!.rows, ...ofIndexes!.rows]
  }

  beforeAll(() => onServer(`CREATE DATABASE ${name}`), 180_000)
  afterAll(async () => {
    await pool.end()
    await onServer(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`)
  }, 180_000)

  it(
    'brings our tables and those of the list of work, and neither tool touches those of the other',
    { timeout: 240_000 },
    async () => {
      // As on a server that has an older version: ours are not at their end, and the list of work is there already.
      await prisma('db', 'migrate', '--db', addressOf(name), '--to', '20261230T1857_add_country_rules')
      await pool.query(getConstructionPlans())
      await pool.query('SELECT pgboss.create_queue(\'kept\', \'{"policy": "standard"}\')')
      const [before, theirs] = [await shapeOf('public'), await shapeOf('pgboss')]

      await migrateAll(addressOf(name))
      const ours = await shapeOf('public')
      expect(ours.length).toBeGreaterThan(before.length)
      expect(await shapeOf('pgboss')).toEqual(theirs)
      expect((await pool.query("SELECT name FROM pgboss.queue WHERE name = 'kept'")).rowCount).toBe(1)

      // Where its tables are missing, it brings them. A second time it changes nothing.
      await pool.query('DROP SCHEMA pgboss CASCADE')
      for (let times = 0; times < 2; times += 1) {
        await migrateAll(addressOf(name))
        expect(await shapeOf('public')).toEqual(ours)
        expect(await shapeOf('pgboss')).toEqual(theirs)
      }
    },
  )
})

// The server has one shop, with everything in it, when this migration comes (docs/adr/0037).
describe('the migration to many shops', { tags: ['database'] }, () => {
  const name = `ziwi_test_${randomBytes(6).toString('hex')}`
  const pool = new Pool({ connectionString: addressOf(name) })
  const TABLES = `SELECT relname AS name FROM pg_class
    WHERE relnamespace = 'public'::regnamespace AND relkind = 'r' AND relname <> 'shop' ORDER BY 1`
  const tables = async () => (await pool.query<{ name: string }>(TABLES)).rows.map((table) => table.name)

  /** One row in every table, with something in each column. All have one id, so each link leads to the one row behind it. */
  async function fillAll() {
    const id = '019b6473-3b2e-7f00-8a77-0123456789ab'
    const ofType: Record<string, unknown> = { uuid: id, integer: 1, bigint: 1, boolean: true, text: 'Été' }
    const ofName: Record<string, unknown> = {
      ...{ currency: 'TND', country: 'tn', language: 'fr', way: 'cash', email: 'Amal@Example.com', reason: 'received' },
      ...{
        state: 'waiting',
        payment_state: 'waiting',
        delivery_state: 'not-sent',
        event: 'ordered',
        cancel_reason: 'other',
      },
      // An e-mail went out, or it was given up.
      given_up_at: null,
    }
    const columns = `SELECT column_name AS name, data_type AS type FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = $1`
    const client = new Client({ connectionString: addressOf(name) })
    await client.connect()
    // In the order of their names a line comes before its product. For this connection alone, no link is looked at.
    await client.query('SET session_replication_role = replica')
    for (const table of await tables()) {
      const { rows } = await client.query<{ name: string; type: string }>(columns, [table])
      const values = rows.map(({ name, type }) =>
        name in ofName ? ofName[name] : (ofType[type] ?? '2026-12-31T10:00:00Z'),
      )
      const [names, places] = [rows.map(({ name }) => `"${name}"`), rows.map((_, at) => `$${at + 1}`)]
      await client.query(`INSERT INTO "${table}" (${names.join()}) VALUES (${places.join()})`, values)
    }
    await client.end()
  }
  const rowsOf = async (table: string) => (await pool.query<Record<string, unknown>>(`SELECT * FROM "${table}"`)).rows

  beforeAll(() => onServer(`CREATE DATABASE ${name}`), 180_000)
  afterAll(async () => {
    await pool.end()
    await onServer(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`)
  }, 180_000)

  it('gives every row to ZIWI, and each column keeps what it had', { timeout: 240_000 }, async () => {
    await prisma('db', 'migrate', '--db', addressOf(name), '--to', '20261231T0653_add_order_notes')
    await fillAll()
    const names = await tables()
    const before = new Map(await Promise.all(names.map(async (table) => [table, await rowsOf(table)] as const)))
    expect(names).toHaveLength(38)
    expect([...before].filter(([, rows]) => rows.length === 0)).toEqual([])

    await migrateAll(addressOf(name))

    const { rows: shops } = await pool.query<{ id: string; address: string }>('SELECT id, address FROM shop')
    expect(shops).toEqual([{ id: expect.any(String) as string, address: 'ziwi' }])
    for (const table of names) {
      const after = await rowsOf(table)
      expect(new Set(after.map((row) => row.shop_id)), table).toEqual(new Set([shops[0]!.id]))
      const old = Object.keys(before.get(table)![0]!)
      const kept = after.map((row) => Object.fromEntries(old.map((column) => [column, row[column]])))
      expect(new Set(kept), table).toEqual(new Set(before.get(table)))
    }
    // The one column that is new beside the shop.
    expect(await rowsOf('order_address')).toMatchObject([{ email: 'Amal@Example.com', customer: 'amal@example.com' }])
  })
})

describe('the two users of database:migrate', { tags: ['database'] }, () => {
  // A user of the whole server, of this test alone: two databases that are made at the same moment both miss it.
  const user = `ziwi_test_${randomBytes(6).toString('hex')}`
  const names = ['a', 'b'].map((letter) => `${user}_${letter}`)
  /** The address of a user on the server of the tests, or on another machine. */
  const as = (name: string, password: string, host = SERVER, database = 'any') =>
    Object.assign(new URL(addressOf(database)), { username: name, password, host }).href
  const app = as(user, "se'cret")
  const said = (work: Promise<unknown>) =>
    work.then(
      () => 'it was done',
      (error: unknown) => {
        const { stderr, stdout } = error as { stderr: string; stdout: string }
        return stdout + stderr
      },
    )

  beforeAll(async () => {
    for (const name of names) await onServer(`CREATE DATABASE ${name}`)
  }, 180_000)
  afterAll(async () => {
    for (const name of names) await onServer(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`)
    await onServer(`DROP ROLE IF EXISTS ${user}`)
  }, 180_000)

  it('make the one of the API when it is missing, also twice at once on one server', { timeout: 240_000 }, async () => {
    // A third one makes this user too, and is not done until both of ours wait for it: so all three surely meet.
    const third = new Client({ connectionString: addressOf(names[0]!) })
    await third.connect()
    await third.query('BEGIN')
    await third.query(`CREATE ROLE ${user} LOGIN PASSWORD 'se''cret'`)
    const migrated = Promise.all(names.map((name) => migrateAll(addressOf(name), app)))
    migrated.catch(() => undefined)
    const waiting = `SELECT FROM pg_stat_activity WHERE wait_event_type = 'Lock' AND starts_with(query, 'CREATE ROLE "${user}"')`
    try {
      await expect.poll(async () => (await onServer(waiting)).length, { timeout: 60_000 }).toBe(2)
    } finally {
      await third.query('COMMIT')
      await third.end()
    }
    const both = await migrated
    for (const { stdout, stderr } of both) expect(stdout + stderr).not.toMatch(/se'cret|se%27cret/)
    // And twice at once on one database, which has it all by then.
    await Promise.all([1, 2].map(() => migrateAll(addressOf(names[0]!), app)))

    const [role] = await onServer(
      `SELECT rolsuper OR rolbypassrls OR rolcreaterole OR rolcreatedb AS "isMore" FROM pg_roles WHERE rolname = '${user}'`,
    )
    expect(role).toEqual({ isMore: false })
    const client = new Client({ connectionString: as(user, "se'cret", SERVER, names[1]) })
    await client.connect()
    try {
      expect((await client.query('SELECT address FROM shop')).rows).toEqual([{ address: 'ziwi' }])
      expect((await client.query('SELECT FROM stock_place')).rowCount).toBe(0)
      const refused = [
        "INSERT INTO shop (address) VALUES ('mine')",
        "UPDATE shop SET address = 'mine'",
        'DELETE FROM shop',
        'DELETE FROM prisma.signatures',
        'DROP TABLE bag',
        'TRUNCATE bag',
        'CREATE TABLE mine (id int)',
      ]
      for (const statement of refused)
        await expect(client.query(statement), statement).rejects.toMatchObject({ code: '42501' })
    } finally {
      await client.end()
    }
  })

  it.each([
    ['the owner for the API too', SERVER, ['ziwi', 'hidden'], 'names ziwi, the owner of the tables'],
    [
      'the password that everybody can read, elsewhere',
      'db.example',
      ['ziwi_app', 'ziwi_app'],
      'a password of its own',
    ],
    ['an address of the API without a user', SERVER, ['', ''], 'names no user'],
  ] as const)(
    'refuse %s, in a sentence without a password',
    { timeout: 60_000 },
    async (_, host, [name, password], why) => {
      const answer = await said(migrateAll(as('ziwi', 'hidden', host), as(name, password)))
      expect(answer).toMatch(/^database:migrate: [^\n]+\n$/)
      expect(answer).toContain(why)
      expect(answer).not.toContain('hidden')
    },
  )

  // For `pg` these win over what stands before the `?`: it would go to another server, or as somebody else, than this tool thinks.
  it.each(['host=db.example', 'hostaddr=192.0.2.1', 'user=hidden', 'password=hidden', 'port=5432'])(
    'refuse an address with %s behind the "?", that of the owner and that of the API',
    { timeout: 60_000 },
    async (word) => {
      const [name] = word.split('=')
      const [db, api] = [as('ziwi', 'hidden'), as(user, 'hidden')]
      for (const [ownerAt, apiAt] of [
        [`${db}?sslmode=disable&${word}`, api],
        [db, `${api}?${word}`],
      ] as const) {
        const answer = await said(migrateAll(ownerAt, apiAt))
        expect(answer).toMatch(/^database:migrate: [^\n]+\n$/)
        expect(answer).toContain(`has "${name}" behind its "?"`)
        expect(answer).not.toContain('hidden')
      }
    },
  )
})
