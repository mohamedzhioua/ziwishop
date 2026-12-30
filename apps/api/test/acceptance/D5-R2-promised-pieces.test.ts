import { randomUUID } from 'node:crypto'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { fillIn } from '../../src/fill-in.js'
import { inEachCurrency, plainProduct, startApp } from '../support/app.js'
import { useDatabase } from '../support/database.js'
import { withoutHurry } from '../support/meeting.js'
import { expectSums, letItRunOut, notEnough, promisesIn, rowsOf } from '../support/promises.js'

interface Product {
  id: string
  stock: { variantId: string; pieces: number; promised: number }[]
}
interface Page {
  colour: { variants: { size: string; soldOut: boolean }[] }
}

// No route hands pieces over to an order yet. So these tests ask the module, as the bag does. Its route: `checkout.test`.
describe('a piece in a checkout is not free, and is free again after the set time', { tags: ['database'] }, () => {
  const { url, pool } = useDatabase()
  let app: NestFastifyApplication
  let promises: ReturnType<typeof promisesIn>
  let coats = 0
  let productId: string
  /** The variants of a new coat, in S and in M. There are 5 pieces of each. */
  let small: string
  let medium: string

  /** What staff see of each size: how many pieces lie there, and how many of them are promised. */
  const numbers = async () => {
    const { stock } = (await app.inject(`/api/admin/products/${productId}`)).json<Product>()
    return stock.map(({ pieces, promised }) => [pieces, promised])
  }
  /** What the page of the product says to every buyer. */
  const soldOut = async () => {
    const page = await app.inject(`/api/shop/products/coat-${coats}-navy?country=fr&language=en`)
    return page.json<Page>().colour.variants.map(({ soldOut }) => soldOut)
  }

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: url })
    promises = promisesIn(app)
    // The table has a check of its own. Without it, only our statements keep a piece from being promised twice.
    const check = `SELECT conname FROM pg_constraint WHERE conrelid = 'stock'::regclass AND conname LIKE 'stock_promised%'`
    const { rows } = await pool.query<{ conname: string }>(check)
    await pool.query(`ALTER TABLE stock DROP CONSTRAINT ${rows[0]!.conname}`)
  })
  beforeEach(async () => {
    coats += 1
    const prices = inEachCurrency(5900)
    const variants = ['S', 'M'].map((size) => ({ size, code: `COAT-${coats}-${size}`, prices }))
    const colours = [{ texts: { en: { name: 'Navy' } }, variants }]
    await fillIn(app, plainProduct(`Coat ${coats}`, { colours }), 5)
    productId = (await app.inject('/api/admin/products')).json<{ products: Product[] }>().products[0]!.id
    const { stock } = (await app.inject(`/api/admin/products/${productId}`)).json<Product>()
    ;[small, medium] = stock.map(({ variantId }) => variantId) as [string, string]
  })
  afterEach(() => expectSums(pool))
  afterAll(() => app.close())

  it('nobody else can have it, the shop says sold out, and once the time is over it can be bought again', async () => {
    const [bag, other] = [randomUUID(), randomUUID()]
    await promises.open(bag, [{ variantId: small, pieces: 5 }])

    expect(await numbers()).toEqual([
      [5, 5],
      [5, 0],
    ])
    expect(await soldOut()).toEqual([true, false])
    const one = [{ variantId: small, pieces: 1 }]
    await expect(promises.open(other, one)).rejects.toEqual(notEnough(small))

    // The time is not over, so the job leaves it.
    await promises.stock.freeWhatRanOut()
    expect(await soldOut()).toEqual([true, false])
    // The row counts, and not the clock: until the job has taken it away, the piece is held.
    await letItRunOut(pool, bag)
    await expect(promises.open(other, one)).rejects.toEqual(notEnough(small))

    await promises.stock.freeWhatRanOut()
    expect(await rowsOf(pool, bag)).toEqual([])
    expect(await soldOut()).toEqual([false, false])
    await promises.open(other, one)
    expect(await numbers()).toEqual([
      [5, 1],
      [5, 0],
    ])
  })

  it('what an order has taken over stays promised, long after its old end and after the job', async () => {
    const [bag, order, left] = [randomUUID(), randomUUID(), randomUUID()]
    const lines = [
      { variantId: small, pieces: 2 },
      { variantId: medium, pieces: 3 },
    ]
    await promises.open(bag, lines)
    await promises.open(left, [{ variantId: medium, pieces: 2 }])
    await letItRunOut(pool, left)
    // Its time is over before it is bought. The job had not come yet, so the pieces are still there for it.
    await letItRunOut(pool, bag)
    await promises.buy(bag, order, lines)

    await promises.stock.freeWhatRanOut()
    expect(await rowsOf(pool, left)).toEqual([])
    expect(await rowsOf(pool, bag)).toEqual([])
    expect(await rowsOf(pool, order)).toEqual(lines.map((line) => ({ ...line, ends: false })))
    expect(await numbers()).toEqual([
      [5, 2],
      [5, 3],
    ])
  })

  it('50 at once want 5 pieces: 5 have one, and each of the 45 others hears that none is free', async () => {
    const bags = Array.from({ length: 50 }, () => randomUUID())
    const other = await pool.connect()
    const answers = await withoutHurry(async () => {
      await other.query('BEGIN')
      await other.query('SELECT id FROM stock WHERE variant_id = $1 FOR UPDATE', [small])
      const open = (bag: string) => promises.open(bag, [{ variantId: small, pieces: 1 }])
      // There are ten connections for saves. The other 40 would wait for one from the start, and give up after four seconds.
      const first = Promise.allSettled(bags.slice(0, 10).map(open))
      const waiting = `SELECT pid FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`
      await expect.poll(async () => (await pool.query(waiting)).rowCount, { timeout: 10_000 }).toBe(10)
      const others = Promise.allSettled(bags.slice(10).map(open))
      await other.query('COMMIT')
      return [...(await first), ...(await others)]
    }).finally(() => other.release(true))

    const refused = answers.filter((answer) => answer.status === 'rejected').map(({ reason }) => reason as unknown)
    expect({ have: answers.length - refused.length, numbers: await numbers() }).toEqual({
      have: 5,
      numbers: [
        [5, 5],
        [5, 0],
      ],
    })
    expect(refused).toEqual(Array.from({ length: 45 }, () => notEnough(small)))
  })
})
