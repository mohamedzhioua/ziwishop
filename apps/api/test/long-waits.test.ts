import { readdir } from 'node:fs/promises'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { param } from '@prisma/orm-postgres/runtime'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import type { PoolClient } from 'pg'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { CONFIG, type Config } from '../src/config.js'
import { Database, type Transaction } from '../src/database/database.js'
import { fillIn, firstProduct } from '../src/fill-in.js'
import { LANGUAGES } from '../src/languages.js'
import { BeingSaved } from '../src/problem-details.js'
import { addPicture, plainProduct, startApp } from './support/app.js'
import { useDatabase } from './support/database.js'
import { plainPicture } from './support/plain-picture.js'

interface Product {
  id: string
  version: number
  stock: { variantId: string; lowLevel: number }[]
  colours: { id: string; variants: { id: string; code: string }[]; pictures: { id: string }[] }[]
}

/** After so many milliseconds the admin gives up a save (`ANSWER_WITHIN_MS` in its `src/lib/api.ts`), and a file. */
const ADMIN_WAITS = { save: 5_000, file: 60_000 }
const BEING_SAVED = {
  type: '/problems/being-saved',
  title: 'Service Unavailable',
  status: 503,
  detail: 'The server could not answer this request.',
}
const SHOP = '/api/shop/ziwi/products?country=fr&language=en'
const WAITING = `SELECT pid FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`

const named = (name: string) => LANGUAGES.map((language) => ({ language, name: language === 'en' ? name : null }))

/** Changes a setting of PostgreSQL for the rest of this transaction. */
async function setNow(tx: Transaction, name: string, milliseconds: number) {
  const values = [name, String(milliseconds)].map((value) => param(value, { codecId: 'pg/text@1' }))
  const set = tx.raw.sql`SELECT set_config(${values[0]!}, ${values[1]!}, true) AS now`
  await tx.query(set.returnsRow({ now: 'pg/text@1' }).build())
}

describe('nobody waits without a limit', { tags: ['database'] }, () => {
  const { url, pool } = useDatabase()
  let app: NestFastifyApplication
  let product: Product
  /** Somebody else, who saves and does not come to an end. */
  let other: PoolClient

  const send = (method: 'GET' | 'POST' | 'PUT' | 'DELETE', address: string, payload?: object) =>
    app.inject({ method, url: `/api/admin/ziwi/${address}`, payload })
  const sendFile = (address: string, payload: string) =>
    app.inject({ method: 'POST', url: `/api/admin/ziwi/${address}`, headers: { 'content-type': 'text/csv' }, payload })
  const read = async () => (await send('GET', `products/${product.id}`)).json<Product>()
  const hold = async (...statements: string[]) => {
    await other.query('BEGIN')
    for (const statement of statements) await other.query(statement)
  }
  const holdProduct = () => hold(`SELECT 1 FROM product WHERE id = '${product.id}' FOR UPDATE`)
  const waiting = async () => (await pool.query(WAITING)).rowCount
  const folder = () => path.join(app.get<Config>(CONFIG).PICTURES_DIR, 'ziwi')
  /** The next save gets shorter limits. Gives back those that it asked for. */
  const shorten = (shorter: { waits?: number; takes?: number }) => {
    const database = app.get(Database)
    const save = database.save.bind(database)
    const asked: { waits?: number; takes?: number } = {}
    vi.spyOn(database, 'save').mockImplementationOnce((field, work, level, limits) => {
      Object.assign(asked, limits)
      return save(field, work, level, { ...limits!, ...shorter })
    })
    return asked
  }

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: url })
    await fillIn(app, firstProduct, 10)
    const { products } = (await send('GET', 'products')).json<{ products: { id: string }[] }>()
    product = { ...product, id: products[0]!.id }
  })
  beforeEach(async () => {
    product = await read()
    other = await pool.connect()
  })
  // It lets go of all that it held, also when a test has failed.
  afterEach(() => other.release(true))
  afterAll(() => app.close())

  it('the shop answers at once while more save one product than there are connections, and each save is told', async () => {
    await holdProduct()
    let told = 0
    const saves = Array.from({ length: 12 }, async () => {
      const from = performance.now()
      const answer = await send('PUT', `products/${product.id}`, product)
      told += 1
      return { answer: answer.json<object>(), took: performance.now() - from }
    })
    await expect.poll(waiting, { timeout: 3_000 }).toBe(10)

    const shop = await app.inject(SHOP)
    expect({ status: shop.statusCode, told }).toEqual({ status: 200, told: 0 })
    expect(shop.json()).toMatchObject({ total: 1 })
    for (const { answer, took } of await Promise.all(saves)) {
      expect(answer).toEqual(BEING_SAVED)
      // A busy computer adds to the time of the limits. That those are shorter than the admin waits is a test below.
      expect(took).toBeLessThan(2 * ADMIN_WAITS.save)
    }
    await other.query('ROLLBACK')
    expect(await read()).toEqual(product)
    // Every connection is free again.
    expect((await send('PUT', `products/${product.id}`, product)).statusCode).toBe(200)
  })

  it('fifty who take a piece of one size at the same moment each get a true answer: ten get one, forty none', async () => {
    const lines = [{ variantId: product.colours[0]!.variants[2]!.id, pieces: 1 }]
    const all = Array.from({ length: 50 }, () => send('POST', 'stock/changes', { reason: 'damaged', lines }))

    const answers = (await Promise.all(all)).map(({ statusCode }) => statusCode)
    expect(answers.sort()).toEqual([...Array<number>(10).fill(200), ...Array<number>(40).fill(409)])
  })

  it('every kind of save gives up after a short time and keeps nothing', async () => {
    const category = (await send('POST', 'categories', { parentId: null, texts: named('Women') })).json<{
      id: string
    }>()
    const guide = (await send('POST', 'size-guides', { texts: named('Knitwear'), measures: [] })).json<{ id: string }>()
    const collection = (await send('POST', 'collections', { texts: named('Linen') })).json<{ id: string }>()
    const bar = (await send('GET', 'bar')).json<{ version: number; countries: { texts: object[] }[] }>()
    const inBar = LANGUAGES.map((language) => ({ language, text: 'Free delivery' }))
    const { sizes } = (await send('GET', 'sizes')).json<{ sizes: object[] }>()
    const [colour] = product.colours
    const { variantId, lowLevel } = product.stock[0]!
    const picture = await plainPicture()
    const kept = async () => {
      const lists = ['size', 'category', 'collection', 'collection_text', 'size_guide', 'bar', 'bar_text']
      const rows = ['product', 'colour', 'variant', 'stock', 'picture', ...lists].map((table) =>
        pool.query<object>(`SELECT * FROM ${table} AS t ORDER BY t::text`),
      )
      return { rows: (await Promise.all(rows)).map(({ rows }) => rows), files: await readdir(folder()) }
    }
    const before = await kept()

    await hold(
      'SELECT 1 FROM product FOR UPDATE',
      'SELECT 1 FROM stock FOR UPDATE',
      'SELECT 1 FROM size FOR UPDATE',
      'SELECT 1 FROM size_guide FOR UPDATE',
      'SELECT 1 FROM bar FOR UPDATE',
      'LOCK TABLE category, collection IN SHARE ROW EXCLUSIVE MODE',
    )
    const saves = {
      show: send('PUT', `products/${product.id}/show`, { version: product.version }),
      hide: send('PUT', `products/${product.id}/hide`),
      pieces: send('POST', 'stock/changes', { reason: 'received', lines: [{ variantId, pieces: 1 }] }),
      lowLevel: send('PUT', 'stock/low-levels', { lines: [{ variantId, lowLevel: lowLevel + 1, seen: lowLevel }] }),
      sizes: send('PUT', 'sizes', { sizes: sizes.toReversed() }),
      category: send('PUT', `categories/${category.id}`, { ...category, texts: named('Men') }),
      collection: send('PUT', `collections/${collection.id}`, { ...collection, texts: named('Wool') }),
      bar: send('PUT', 'bar', {
        version: bar.version,
        countries: bar.countries.map((one) => ({ ...one, texts: inBar })),
      }),
      sizeGuide: send('PUT', `size-guides/${guide.id}`, { ...guide, texts: named('Shirts') }),
      newPicture: app.inject({
        method: 'POST',
        url: `/api/admin/ziwi/colours/${colour!.id}/pictures`,
        headers: { 'content-type': 'image/png' },
        payload: picture,
      }),
      takenAway: send('DELETE', `pictures/${colour!.pictures[0]!.id}`),
    }
    const answers = Object.entries(saves).map(async ([kind, answer]) => [kind, (await answer).json<object>()] as const)
    expect(Object.fromEntries(await Promise.all(answers))).toEqual(
      Object.fromEntries(Object.keys(saves).map((kind) => [kind, BEING_SAVED])),
    )
    await other.query('ROLLBACK')
    expect(await kept()).toEqual(before)
  })

  it('a save is not done again after such a wait, and what it waited before counts', async () => {
    await holdProduct()
    const limits: number[] = []
    const save = app.get(Database).save(
      '/version',
      async (tx) => {
        const setting = tx.raw.sql`SELECT setting AS now FROM pg_settings WHERE name = 'statement_timeout'`
        limits.push(Number((await tx.query(setting.returnsRow({ now: 'pg/text@1' }).build()).firstOrThrow()).now))
        if (limits.length === 1) {
          await sleep(500)
          // Another product has this code. So the whole save is done again.
          await tx.orm.public.Variant.where({ id: product.colours[0]!.variants[0]!.id }).updateFirst({
            code: product.colours[0]!.variants[1]!.code,
          })
        }
        // The rest of its time would be long. What it waits for now ends at once.
        await setNow(tx, 'statement_timeout', 50)
        await tx.orm.public.Product.where({ id: product.id }).updateAndCount({ isShown: false })
      },
      'ReadCommitted',
      { waits: 20_000, takes: 30_000 },
    )

    await expect(save).rejects.toBeInstanceOf(BeingSaved)
    expect(limits).toHaveLength(2)
    expect(limits[1]).toBeLessThanOrEqual(19_500)
  })

  it('waits for two others no longer than for one, so nobody sends a delivery again that is kept', async () => {
    const [first, second] = product.stock.map(({ variantId }) => variantId).toSorted()
    const lines = [first, second].map((variantId) => ({ variantId, pieces: 1 }))
    const another = await pool.connect()
    try {
      await hold(`SELECT 1 FROM stock WHERE variant_id = '${first}' FOR UPDATE`)
      await another.query('BEGIN')
      await another.query(`SELECT 1 FROM stock WHERE variant_id = '${second}' FOR UPDATE`)
      const answer = send('POST', 'stock/changes', { reason: 'received', lines }).then((given) => given.json<object>())
      await expect.poll(waiting, { timeout: 3_000 }).toBe(1)
      await sleep(3_000)
      await other.query('ROLLBACK')
      // The admin has given it up by then.
      await Promise.race([answer, sleep(3_000)])
      await another.query('ROLLBACK')

      expect(await answer).toEqual(BEING_SAVED)
      expect((await read()).stock).toEqual(product.stock)
    } finally {
      another.release(true)
    }
  })

  it('is told the same when PostgreSQL ends the save before Prisma does', async () => {
    const save = app.get(Database).save('', async (tx) => {
      // PostgreSQL counts already, and only begins again after a 0.
      await setNow(tx, 'transaction_timeout', 0)
      await setNow(tx, 'transaction_timeout', 50)
      await tx.query(tx.raw.sql`SELECT pg_sleep(5)::text AS now`.returnsRow({ now: 'pg/text@1' }).build())
    })

    await expect(save).rejects.toBeInstanceOf(BeingSaved)
  })

  it('has limits shorter than the admin waits, and leaves them to nobody who gets the connection after it', async () => {
    const limitsOf = async (tx: Transaction) => {
      const asked = tx.raw.sql`SELECT pg_backend_pid()::text AS pid,
        (SELECT json_object_agg(name, setting::int)::text FROM pg_settings WHERE name LIKE '%_timeout') AS limits`
      const row = tx.query(asked.returnsRow({ pid: 'pg/text@1', limits: 'pg/text@1' }).build()).firstOrThrow()
      const { pid, limits } = await row
      return {
        pid,
        ...(JSON.parse(limits) as Record<'lock_timeout' | 'statement_timeout' | 'transaction_timeout', number>),
      }
    }
    const database = app.get(Database)
    const long = await database.save('', limitsOf, 'ReadCommitted', { waits: 10_000, takes: 65_000, isLong: true })
    const form = await database.save('', limitsOf)

    expect(long).toMatchObject({ lock_timeout: 10_000, statement_timeout: 0 })
    expect(form).toMatchObject({ pid: long.pid, lock_timeout: 0 })
    // The admin still waits when these are over.
    expect(form.statement_timeout).toBeGreaterThan(0)
    expect(form.statement_timeout).toBeLessThan(ADMIN_WAITS.save)
    expect(form.transaction_timeout).toBeGreaterThan(0)
    expect(form.transaction_timeout).toBeLessThan(ADMIN_WAITS.save)
  })

  it('a picture stays with its files when nobody can say whether its row was kept', async () => {
    const database = app.get(Database)
    const save = database.save.bind(database)
    vi.spyOn(database, 'save')
      .mockImplementationOnce(async (field, work) => {
        await save(field, work)
        throw new Error('The connection broke.')
      })
      .mockRejectedValueOnce(new BeingSaved())

    // Not "nothing was saved": this one was.
    await expect(addPicture(app, product.colours[0]!.id)).rejects.toThrow('"status":500')
    const { colours } = await read()
    expect(colours[0]!.pictures).toHaveLength(product.colours[0]!.pictures.length + 1)
    expect(await readdir(path.join(folder(), colours[0]!.pictures.at(-1)!.id))).toHaveLength(5)
  })

  describe('a file with products', () => {
    const file = (name: string) => `code,name:en\r\nMERINO-NAVY-S,${name}\r\n`
    const look = async (content: string) => {
      const answer = await sendFile('products/file/look', content)
      expect(answer.statusCode, answer.body).toBe(200)
      return answer.json<{ seen: string; changedProducts: number }>()
    }

    it('waits longer than a form for one of its products, and then says who is in its way', async () => {
      await holdProduct()
      const asked = shorten({ waits: 100 })

      expect((await sendFile('products/file/look', file('Jumper'))).json()).toEqual(BEING_SAVED)
      // A form that waits for something else holds its product for as long as it may wait.
      expect(asked.waits).toBeGreaterThan(ADMIN_WAITS.save)
    })

    it('ends by itself after its time, keeps nothing and frees its place and its connection', async () => {
      await fillIn(app, plainProduct('Scarf'))
      const { seen } = await look(file('Jumper'))
      await holdProduct()
      const asked = shorten({ takes: 500 })

      const answer = await sendFile(`products/file?seen=${seen}`, file('Jumper'))
      expect(answer.json()).toEqual({ ...BEING_SAVED, type: 'about:blank' })
      // The admin has gone by then.
      expect(asked.takes).toBeGreaterThan(ADMIN_WAITS.file)
      // The product is still held. So whoever would go on with this file would still wait for it.
      await expect.poll(waiting, { timeout: 3_000 }).toBe(0)
      expect(await look('code,name:en\r\nScarf-NAVY-M,Shawl\r\n')).toMatchObject({ changedProducts: 1 })
      await other.query('ROLLBACK')
      expect(await read()).toEqual(product)
    })
  })
})
