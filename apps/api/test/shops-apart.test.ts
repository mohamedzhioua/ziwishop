import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { param } from '@prisma/orm-postgres/runtime'
import { Pool, type PoolClient } from 'pg'
import { afterAll, beforeAll, describe, expect, inject, it, vi } from 'vitest'
import { Database, type Transaction } from '../src/database/database.js'
import { inShop, onceSafe, ShopPool } from '../src/database/shop-pool.js'
import { fillIn } from '../src/fill-in.js'
import { jobsOf } from '../src/jobs.js'
import { inEachCurrency, plainProduct, startApp } from './support/app.js'
import { useDatabase } from './support/database.js'
import { buy } from './support/purchase.js'

const CODES = ['COAT-NAVY-M', 'COAT-NAVY-L']

/** What one connection says of itself: which one it is, its shop, and the variants that it sees. */
interface Seen {
  pid: number
  shop: string
  variants: string[]
}
const ASK = `SELECT pg_backend_pid() AS pid, coalesce(current_setting('app.shop', true), '') AS shop,
  coalesce((SELECT string_agg(id::text, ' ' ORDER BY id) FROM variant), '') AS variants`

/** The innermost error is the one of PostgreSQL. */
function codeOf(error: unknown): string | undefined {
  const { cause, sqlState, code } = error as { cause?: unknown; sqlState?: string; code?: string }
  return cause instanceof Error ? codeOf(cause) : (sqlState ?? code)
}
/** PostgreSQL refuses it for this reason: the rule of a table, a link that leads to nothing, or a column that is empty. */
const isRefused = async (work: PromiseLike<unknown>, reason: string) => {
  const error: unknown = await work.then(
    () => new Error('it was taken'),
    (why: unknown) => why,
  )
  expect(codeOf(error), String(error)).toBe(reason)
}
const [BY_THE_RULE, NO_LINK] = ['42501', '23503']

// Two shops with a product at the same address, with the same codes and sizes, and with one buyer who is a customer of both. Only the
// names, the prices and the ids differ. Nothing around these tests says a shop, as it is when somebody asks the API.
describe('two shops in one database', { tags: ['database'] }, () => {
  const { url, pool } = useDatabase({ isInShop: false })
  const ziwi = inject('ziwi')
  let app: NestFastifyApplication
  let database: Database
  let other: string
  /** The ids of each shop. */
  const ids: Record<string, { variants: string[]; colour: string; product: string; size: string }> = {}

  /** Does `work` as if the other shop were the one that the API works for. */
  async function forTheOther<Result>(work: () => Promise<Result>): Promise<Result> {
    const shopAt = vi.spyOn(database, 'shopAt').mockResolvedValue(other)
    try {
      return await work()
    } finally {
      shopAt.mockRestore()
    }
  }
  const query = (sql: Transaction['raw']['sql']) => {
    const seen = sql`SELECT pg_backend_pid() AS pid, coalesce(current_setting('app.shop', true), '') AS shop,
      coalesce((SELECT string_agg(id::text, ' ' ORDER BY id) FROM variant), '') AS variants`
    return seen.returnsRow({ pid: 'pg/int4@1', shop: 'pg/text@1', variants: 'pg/text@1' }).build()
  }
  const plain = ([row]: readonly { pid: number; shop: string; variants: string }[]): Seen => ({
    ...row!,
    variants: row!.variants.split(' ').filter(Boolean),
  })
  /** One question, and one within a save: they have a pool each. */
  const look = async () => plain(await database.client.query(query(database.client.raw.sql)))
  const lookInSave = () => database.save('', async (tx) => plain([...(await tx.query(query(tx.raw.sql)))]))
  const nothing = { shop: '', variants: [] }
  const uuid = (id: string) => param(id, { codecId: 'pg/uuid@1' })
  const inZiwi = <Result>(work: (tx: Transaction) => PromiseLike<Result>) =>
    inShop(ziwi, () => database.save('', async (tx) => await work(tx)))
  const sleeps = (sql: Transaction['raw']['sql'], seconds: number) =>
    sql`SELECT pg_sleep(${param(seconds, { codecId: 'pg/float8@1' })})::text AS slept`
      .returnsRow({ slept: 'pg/text@1' })
      .build()

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: url })
    database = app.get(Database)
    other = (await pool.query<{ id: string }>("INSERT INTO shop (address) VALUES ('other') RETURNING id")).rows[0]!.id
    // What the migration wrote for the first shop.
    for (const table of ['bar', 'stock_place']) await pool.query(`INSERT INTO ${table} (shop_id) VALUES ($1)`, [other])
    await pool.query(
      `INSERT INTO country_rule (shop_id, country, currency, delivery, free_from, return_days, return_fee)
       SELECT $1, country, currency, delivery, free_from, return_days, return_fee FROM country_rule`,
      [other],
    )
    const variants = CODES.map((code) => ({ size: code.at(-1)!, code, prices: inEachCurrency(5900) }))
    const coat = plainProduct('Coat', { colours: [{ texts: { en: { name: 'Navy' } }, variants }] })
    await fillIn(app, coat, 9)
    await forTheOther(() => fillIn(app, coat, 9))
    await pool.query("UPDATE product_text SET name = 'Theirs' WHERE shop_id = $1", [other])
    await pool.query('UPDATE price SET amount = amount + 100 WHERE shop_id = $1', [other])
    for (const shop of [ziwi, other]) {
      const { rows } = await pool.query<{ variants: string[]; colour: string; product: string; size: string }>(
        `SELECT array_agg(variant.id::text ORDER BY variant.id) AS variants, colour.id AS colour, product_id AS product,
           min(size_id::text) AS size FROM variant JOIN colour ON colour.id = colour_id
         WHERE variant.shop_id = $1 GROUP BY colour.id`,
        [shop],
      )
      ids[shop] = rows[0]!
    }
  })
  afterAll(() => app.close())

  it('a request sees its own shop alone, in a list, by an id, and in a file that is read after the request', async () => {
    const listed = async () => {
      const { products } = (await app.inject('/api/admin/products')).json<{ products: { id: string }[] }>()
      return products.map(({ id }) => id)
    }
    expect(await listed()).toEqual([ids[ziwi]!.product])
    expect(await forTheOther(listed)).toEqual([ids[other]!.product])

    expect((await app.inject(`/api/admin/products/${ids[ziwi]!.product}`)).statusCode).toBe(200)
    expect((await app.inject(`/api/admin/products/${ids[other]!.product}`)).statusCode).toBe(404)

    // One address, two products.
    const page = async () => {
      const answer = await app.inject('/api/shop/products/coat-navy?country=fr&language=en')
      const { name, colour } = answer.json<{ name: string; colour: { variants: { price: { amount: number } }[] } }>()
      return [name, ...colour.variants.map(({ price }) => price.amount)]
    }
    expect(await page()).toEqual(['Coat', 5900, 5900])
    expect(await forTheOther(page)).toEqual(['Theirs', 6000, 6000])

    const file = (await app.inject('/api/admin/products/file?language=en')).body
    expect(CODES.map((code) => file.split(code).length - 1)).toEqual([1, 1])
  })

  it('a purchase takes the pieces of its own shop, and a job does its work in its shop', async () => {
    const promised = async () => {
      const sums = 'SELECT shop_id AS shop, sum(promised)::int AS pieces FROM stock GROUP BY shop_id'
      const { rows } = await pool.query<{ shop: string; pieces: number }>(sums)
      return [ziwi, other].map((id) => rows.find(({ shop }) => shop === id)!.pieces)
    }
    await forTheOther(() => buy(app, [[CODES[0]!, 2]]))
    expect(await promised()).toEqual([0, 2])
    await buy(app, [[CODES[0]!, 1]])
    expect(await promised()).toEqual([1, 2])
    // One buyer with one e-mail address: each shop knows its own order of them.
    const known = async () => {
      const payload = { page: 1, size: 24, search: null }
      return (await app.inject({ method: 'POST', url: '/api/admin/customers/search', payload })).json<object>()
    }
    expect(await known()).toMatchObject({ total: 1, customers: [{ orders: 1 }] })
    expect(await forTheOther(known)).toMatchObject({ total: 1, customers: [{ orders: 1 }] })

    const forgotten = async () => {
      const left = 'SELECT shop_id AS shop FROM bag ORDER BY shop_id = $1 DESC'
      return (await pool.query<{ shop: string }>(left, [ziwi])).rows.map(({ shop }) => shop)
    }
    await pool.query("INSERT INTO bag (shop_id, fingerprint, country) VALUES ($1, 'old', 'tn'), ($2, 'old', 'tn')", [
      ziwi,
      other,
    ])
    await pool.query("UPDATE bag SET changed_at = now() - interval '5 years'")
    expect(new Set(await forgotten())).toEqual(new Set([ziwi, other]))
    await jobsOf(app)['delete-old-bags']({}, false)
    expect(new Set(await forgotten())).toEqual(new Set([other]))
  })

  it('without a shop a question finds nothing, and a write is refused, by Prisma and by hand', async () => {
    expect(await look()).toMatchObject(nothing)
    expect(await database.client.orm.public.Variant.select('id').all()).toEqual([])

    await isRefused(
      database.save('', (tx) => tx.orm.public.Size.create({ name: 'X', place: 1 })),
      BY_THE_RULE,
    )
    const byHand = (tx: Transaction) => tx.raw.sql`INSERT INTO size (name, place) VALUES ('X', 1)`
    await isRefused(
      database.save('', (tx) => tx.execute(byHand(tx).affectedCount().build())),
      BY_THE_RULE,
    )
    const changed = (tx: Transaction) =>
      tx.orm.public.Size.where((size) => size.place.gt(0)).updateAndCount({ place: 9 })
    expect(await database.save('', changed)).toBe(0)
    // What is no id at all opens nothing either.
    await isRefused(inShop("' OR true --", look), '22P02')
  })

  it('a row of the other shop, asked for by its id, is not there, and nothing is written into that shop', async () => {
    const [own, theirs] = [ids[ziwi]!, ids[other]!]
    const [id] = theirs.variants
    const find = (wanted: string) => inShop(ziwi, () => database.client.orm.public.Variant.where({ id: wanted }).all())
    expect(await find(own.variants[0]!)).toHaveLength(1)
    expect(await find(id!)).toEqual([])

    expect(await inZiwi((tx) => tx.orm.public.Variant.where({ id: id! }).updateAndCount({ forSale: false }))).toBe(0)
    expect(await inZiwi((tx) => tx.orm.public.Price.where({ variantId: id! }).deleteAndCount())).toBe(0)
    const held = (tx: Transaction) =>
      tx.raw.sql`SELECT place_id AS id FROM stock WHERE variant_id = ${uuid(id!)} FOR UPDATE`
    expect([...(await inZiwi((tx) => tx.query(held(tx).returnsRow({ id: 'pg/uuid@1' }).build())))]).toEqual([])

    await isRefused(
      inZiwi((tx) => tx.orm.public.Size.create({ shopId: other, name: 'X', place: 1 })),
      BY_THE_RULE,
    )
    await isRefused(
      inZiwi((tx) => tx.orm.public.Size.where({ id: own.size }).updateAndCount({ shopId: other })),
      BY_THE_RULE,
    )
  })

  it('a link to the other shop leads to nothing, and what is unique is so in each shop', async () => {
    const price = { amount: 1, currency: 'TND' as const, holdsFrom: new Date() }
    const [variantId] = ids[other]!.variants
    await isRefused(
      inZiwi((tx) => tx.orm.public.Price.create({ ...price, variantId: variantId! })),
      NO_LINK,
    )
    // Also for the owner, who may pass over the rule: the link itself has the shop in it.
    const byOwner = `INSERT INTO price (shop_id, variant_id, amount, currency, holds_from) VALUES ($1, $2, 1, 'TND', now())`
    await isRefused(pool.query(byOwner, [ziwi, variantId]), NO_LINK)

    const { rows } = await pool.query('SELECT code, count(*)::int AS shops FROM variant GROUP BY code ORDER BY code')
    expect(rows).toEqual(CODES.toSorted().map((code) => ({ code, shops: 2 })))
  })

  it('ON CONFLICT does not reach the row of the other shop', async () => {
    const theirs = async () =>
      (await pool.query('SELECT id, version FROM bar WHERE shop_id = $1', [other])).rows[0] as Bar
    interface Bar {
      id: string
      version: number
    }
    const before = await theirs()
    const version = { version: 'pg/int4@1' } as const
    await isRefused(
      inZiwi((tx) =>
        tx.query(
          tx.raw.sql`INSERT INTO bar (id) VALUES (${uuid(before.id)}) ON CONFLICT (id) DO UPDATE SET version = 99
            RETURNING version`
            .returnsRow(version)
            .build(),
        ),
      ),
      BY_THE_RULE,
    )
    const kept = await inZiwi((tx) =>
      tx.query(
        tx.raw.sql`INSERT INTO bar (id) VALUES (${uuid(before.id)}) ON CONFLICT DO NOTHING RETURNING version`
          .returnsRow(version)
          .build(),
      ),
    )
    expect([...kept]).toEqual([])
    expect(await theirs()).toEqual(before)
  })

  describe('the next one on the same connection has no shop', () => {
    /** What fails, with the error that it must fail with, and how the next one looks: through the same pool. */
    const fails: [string, () => PromiseLike<unknown>, string | RegExp, () => Promise<Seen>][] = [
      [
        'after a question that fails',
        () => database.client.query(database.client.raw.sql`SELECT 1 / 0 AS n`.returnsRow({ n: 'pg/int4@1' }).build()),
        '22012',
        look,
      ],
      [
        'after a transaction of the questions that throws',
        () =>
          database.client.transaction(async (tx) => {
            await tx.query(query(tx.raw.sql))
            throw new Error('thrown')
          }),
        /thrown/,
        look,
      ],
      [
        'after a save that fails',
        () =>
          database.save(
            '',
            async (tx) => await tx.query(tx.raw.sql`SELECT 1 / 0 AS n`.returnsRow({ n: 'pg/int4@1' }).build()),
          ),
        '22012',
        lookInSave,
      ],
      [
        'after a save that waited too long',
        () =>
          database.save('', async (tx) => await tx.query(sleeps(tx.raw.sql, 2)), 'ReadCommitted', {
            waits: 300,
            takes: 4_000,
          }),
        /./,
        lookInSave,
      ],
    ]
    it.each(fails)('%s', async (_, work, reason, next) => {
      const { pid, shop } = await inShop(ziwi, next)
      expect(shop).toBe(ziwi)
      const failed: unknown = await inShop(ziwi, work).then(
        () => undefined,
        (error: unknown) => error,
      )
      expect(failed).toBeInstanceOf(Error)
      if (typeof reason === 'string') expect(codeOf(failed)).toBe(reason)
      else expect(String(failed)).toMatch(reason)
      expect(await next()).toEqual({ pid, ...nothing })
      expect(await inShop(other, next)).toEqual({ pid, shop: other, variants: ids[other]!.variants })
    })

    it('and the connection itself has none while nobody has it', async () => {
      const shops = new ShopPool(url, 5_000, onceSafe())
      try {
        const ask = async (client: PoolClient) => (await client.query<{ pid: number; shop: string }>(ASK)).rows[0]!
        const client = await inShop(ziwi, () => shops.connect())
        const { pid, shop } = await ask(client)
        expect(shop).toBe(ziwi)
        client.release()

        // Past what this pool does when it hands one out.
        const bare = await (Pool.prototype.connect as () => Promise<PoolClient>).call(shops)
        const left = await ask(bare).finally(() => bare.release())
        expect(left).toMatchObject({ pid, shop: '' })
      } finally {
        await shops.end()
      }
    })
  })

  it.each([
    ['in a question', () => look, () => database.client.query(sleeps(database.client.raw.sql, 20))],
    ['in a save', () => lookInSave, () => database.save('', async (tx) => await tx.query(sleeps(tx.raw.sql, 3)))],
  ])('a connection that is lost %s: the next one is for its own shop', async (_, next, work) => {
    const { pid } = await inShop(ziwi, next())
    const lost = inShop(ziwi, async () => await work()).then(
      () => 'it was answered',
      () => 'lost',
    )
    const isAsleep = `SELECT FROM pg_stat_activity WHERE pid = $1 AND wait_event = 'PgSleep'`
    await expect.poll(async () => (await pool.query(isAsleep, [pid])).rowCount, { timeout: 2_500 }).toBe(1)
    await pool.query('SELECT pg_terminate_backend($1)', [pid])
    expect(await lost).toBe('lost')

    // PostgreSQL says that it ends the connection a moment before it does. Whoever asks in between gets an error, and no rows.
    const after = await vi.waitFor(() => inShop(other, next()), { timeout: 5_000 })
    expect(after).toMatchObject({ shop: other, variants: ids[other]!.variants })
    expect(after.pid).not.toBe(pid)
    expect(await next()()).toMatchObject(nothing)
  })

  it('fifty at once: each gets the rows of its own shop', { timeout: 120_000 }, async () => {
    const wanted = [ziwi, other, null]
    for (let round = 0; round < 60; round += 1) {
      const asked = Array.from({ length: 50 }, (_, at) => wanted[(at + round) % wanted.length]!)
      const seen = await Promise.all(asked.map((shop) => (shop ? inShop(shop, look) : look())))
      const expected = asked.map((shop) => (shop ? { shop, variants: ids[shop]!.variants } : nothing))
      expect(seen.map(({ shop, variants }) => ({ shop, variants }))).toEqual(expected)
    }
  })

  it('what holds a row for long, and a save within it, are for the shop. So is each of the three tries of a save', async () => {
    const seen: string[] = []
    await inShop(ziwi, () =>
      database.holding(
        async (tx) => plain([...(await tx.query(query(tx.raw.sql)))]),
        async (held) => {
          seen.push(held.shop, (await lookInSave()).shop)
        },
      ),
    )
    expect(seen).toEqual([ziwi, ziwi])
    expect(await look()).toMatchObject(nothing)

    const tries: string[] = []
    const refused = inZiwi(async (tx) => {
      tries.push(plain([...(await tx.query(query(tx.raw.sql)))]).shop)
      const collide = tx.raw.sql`DO $$ BEGIN RAISE EXCEPTION 'met' USING ERRCODE = '40001'; END $$`
      await tx.execute(collide.affectedCount().build())
    })
    await expect(refused).rejects.toThrow()
    expect(tries).toEqual([ziwi, ziwi, ziwi])
  })

  it('when the shop cannot be set or taken off, the connection is cut and gives no answer', async () => {
    const may = (verb: string) =>
      pool.query(
        `${verb} EXECUTE ON FUNCTION set_config(text, text, boolean) ${verb === 'GRANT' ? 'TO' : 'FROM'} PUBLIC`,
      )
    const shops = new ShopPool(url, 5_000, onceSafe())
    try {
      const pidOf = async (client: PoolClient) => (await client.query<{ pid: number }>(ASK)).rows[0]!.pid
      const client = await inShop(ziwi, () => shops.connect())
      const pid = await pidOf(client)
      await may('REVOKE')
      // It still has the shop ZIWI when it comes back. Whoever comes next must not get it.
      client.release()
      const next = inShop(other, async () => {
        const got = await shops.connect()
        // Given back as if all were well: that it is not handed on again is for the pool alone.
        return await pidOf(got).finally(() => got.release())
      })
      await expect(next).rejects.toThrow()
      await may('GRANT')
      const isThere = 'SELECT FROM pg_stat_activity WHERE pid = $1'
      await expect.poll(async () => (await pool.query(isThere, [pid])).rowCount, { timeout: 5_000 }).toBe(0)
      const later = await inShop(other, () => shops.connect())
      expect((await later.query<{ shop: string }>(ASK)).rows[0]!.shop).toBe(other)
      later.release()
    } finally {
      await may('GRANT')
      await shops.end()
    }
  })

  // The eleventh waits 4 seconds for a place, and PostgreSQL works on the questions of the first ten for 15.
  it('a save that is given up while PostgreSQL still works on its question frees its place at once', async () => {
    const limits = { waits: 30_000, takes: 2_000 }
    const given = Array.from({ length: 10 }, () =>
      inShop(ziwi, () =>
        database.save(
          '',
          async (tx) => {
            const noLimit = tx.raw.sql`SELECT set_config('transaction_timeout', '0', true) AS now`
            await tx.query(noLimit.returnsRow({ now: 'pg/text@1' }).build())
            await tx.query(sleeps(tx.raw.sql, 15))
          },
          'ReadCommitted',
          limits,
        ),
      ),
    )
    const next = inShop(ziwi, lookInSave)
    const all = await Promise.allSettled(given)
    expect(all.map(({ status }) => status)).toEqual(given.map(() => 'rejected'))
    const sleeping = `SELECT FROM pg_stat_activity WHERE datname = current_database() AND query LIKE 'SELECT pg_sleep%' AND state = 'active'`
    expect((await pool.query(sleeping)).rowCount).toBe(10)
    expect((await next).shop).toBe(ziwi)
  })

  it('work for one shop that begins some for another one is an error. For the same one it is none', async () => {
    await expect(inShop(ziwi, () => inShop(other, look))).rejects.toThrow('This work is for one shop')
    expect((await inShop(ziwi, () => inShop(ziwi, look))).shop).toBe(ziwi)
  })

  it('a question that is asked within a shop and waited for outside of it is still for that shop', async () => {
    const asked = inShop(ziwi, () => database.client.orm.public.Variant.select('id').all())
    expect((await asked).map(({ id }) => id).toSorted()).toEqual(ids[ziwi]!.variants)
  })
})

it('nothing but the pool and the tables names the setting that says the shop', () => {
  const src = path.resolve(import.meta.dirname, '../src')
  const names = readdirSync(src, { recursive: true, encoding: 'utf8' })
    .filter(
      (file) => /\.(ts|json|prisma)$/.test(file) && readFileSync(path.join(src, file), 'utf8').includes('app.shop'),
    )
    .map((file) => file.replaceAll(path.sep, '/'))
  const tables = ['contract.d.ts', 'contract.json', 'contract.prisma'].map((name) => `database/${name}`)
  expect(names.toSorted()).toEqual([...tables, 'database/shop-pool.ts'])
})
