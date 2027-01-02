import { randomUUID } from 'node:crypto'
import { readdir } from 'node:fs/promises'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import type { LoggerService } from '@nestjs/common'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import type { Pool } from 'pg'
import sharp from 'sharp'
import { afterAll, afterEach, aroundEach, beforeAll, beforeEach, describe, expect, inject, it, vi } from 'vitest'
import { CONFIG, type Config } from '../src/config.js'
import { Database } from '../src/database/database.js'
import { inShop, shopHere, type Shop } from '../src/database/shop-pool.js'
import { fillIn } from '../src/fill-in.js'
import { jobsOf } from '../src/jobs.js'
import { JOBS, type JobName } from '../src/known-jobs.js'
import { BagService } from '../src/modules/bag/bag.service.js'
import { CatalogueService } from '../src/modules/catalogue/catalogue.service.js'
import { ProductsFileRepository } from '../src/modules/catalogue/products-file.repository.js'
import { OrderEmailService } from '../src/modules/order/order-email.service.js'
import { PaymentService } from '../src/modules/payment/payment.service.js'
import { WorkList, type Work } from '../src/work-list.js'
import { inEachCurrency, plainProduct, startApp } from './support/app.js'
import { browser, inBag } from './support/browser.js'
import { useDatabase, ziwi } from './support/database.js'
import { withoutHurry } from './support/meeting.js'
import { letItRunOut } from './support/promises.js'
import { atCheckout, buy, BUYER, HERE } from './support/purchase.js'
import { openShop } from './support/shops.js'
import { standIn } from './support/stand-in.js'

const SOON = { timeout: 60_000, interval: 100 }
const LONG = { timeout: 180_000 }
const ADDRESSES = ['ziwi', 'other'] as const
const THERE = { ...HERE, shop: 'other' }
const WAITS_FOR_A_LOCK = `SELECT pid FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`
const NO_SHOP = {
  type: '/problems/no-shop',
  title: 'Not Found',
  status: 404,
  detail: 'There is no shop at this address.',
}

// What the rule of PostgreSQL does not reach: the work that nobody waits for, the files, the cookies, the memory of the program and
// its log. Two shops have the same product, with the same code.
describe('two shops in one program', { tags: ['database'], timeout: 60_000 }, () => {
  const { url, pool } = useDatabase({ isInShop: false })
  let app: NestFastifyApplication
  let database: Database
  const shops: Record<string, Shop & { id: string }> = {}
  const colours: Record<string, string> = {}
  const ends: (() => Promise<unknown>)[] = []

  // How long a save may take is another test. Here a busy computer changes no answer.
  aroundEach((run) => withoutHurry(run))

  const both = <Result>(work: (shop: Shop & { id: string }) => Promise<Result>) =>
    Promise.all(ADDRESSES.map((address) => work(shops[address]!)))
  const ofEach = (what: string) =>
    Promise.all(
      ADDRESSES.map(async (address) => {
        const count = `SELECT count(*)::int AS count FROM ${what} AND shop_id = $1`
        return (await pool.query<{ count: number }>(count, [shops[address]!.id])).rows[0]!.count
      }),
    )
  function logOf() {
    const lines: string[] = []
    const keep = (...words: unknown[]) => lines.push(words.map(String).join(' '))
    app.useLogger({ log: keep, warn: keep, error: keep } satisfies LoggerService)
    return () => lines.join('\n')
  }

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: url })
    database = app.get(Database)
    shops.ziwi = { address: 'ziwi', id: inject('ziwi') }
    shops.other = await openShop(pool, 'other')
    const variants = [{ size: 'M', code: 'COAT-M', prices: inEachCurrency(5900) }]
    const coat = plainProduct('Coat', { colours: [{ texts: { en: { name: 'Navy' } }, variants }] })
    for (const address of ADDRESSES) {
      await withoutHurry(() => inShop(shops[address]!, () => fillIn(app, coat, 50)))
      const { rows } = await pool.query<{ id: string }>('SELECT id FROM colour WHERE shop_id = $1', [
        shops[address]!.id,
      ])
      colours[address] = rows[0]!.id
    }
  }, 120_000)
  afterEach(async () => {
    vi.restoreAllMocks()
    app.useLogger(false)
    await Promise.all(ends.splice(0).map((end) => end()))
  })
  afterAll(() => app.close())

  describe('the address', () => {
    it('without such a shop says so before it looks at anything else, and names no shop', async () => {
      const wrong = ['nowhere', 'ZIWI', 'Other', 'zi.wi', 'ziwi%20', "'", 'z'.repeat(31), '%D8%B2']
      for (const address of wrong) {
        // No country, no language, and no page for it: each of these would be a 400.
        for (const question of [`shop/${address}/products`, `shop/${address}`, `admin/${address}/products/1`]) {
          const answer = await app.inject(`/api/${question}`)
          expect(answer.json(), question).toEqual(NO_SHOP)
          expect(answer.headers['content-type']).toContain('application/problem+json')
        }
      }
      expect((await app.inject('/api/shop/ziwi/products')).statusCode).toBe(400)
      // Every other 404 stays what it was.
      expect((await app.inject(`/api/admin/ziwi/products/${randomUUID()}`)).json()).toMatchObject({
        type: 'about:blank',
      })
    })

    it('of a shop that is there is asked for once. One that is not is never remembered', async () => {
      const own = database as unknown as { shops: Map<string, Shop>; shopWhere: () => Promise<Shop> }
      await both(({ address }) => app.inject(`/api/shop/${address}`))
      const asked = vi.spyOn(own, 'shopWhere')
      await both(({ address }) => app.inject(`/api/shop/${address}`))
      expect(asked).not.toHaveBeenCalled()
      for (let at = 0; at < 30; at += 1) await app.inject(`/api/shop/made-up-${at}`)
      expect(asked).toHaveBeenCalledTimes(30)
      await app.inject('/api/shop/MADE-UP')
      expect(asked).toHaveBeenCalledTimes(30)
      expect([...own.shops.keys()].toSorted()).toEqual(['other', 'ziwi'])
    })

    it('is no reason to wait for ever: when the database hangs, what needs none is answered all the same', async () => {
      const between = await standIn()
      const through = new URL(url)
      through.port = String(between.port)
      const justStarted = await startApp({ DATABASE_URL: through.href })
      try {
        await justStarted.get(Database).ping()
        between.hang()
        const answer = await justStarted.inject('/api/admin/other/facts')
        expect(answer.statusCode, answer.body).toBe(200)
        expect((await justStarted.inject('/api/shop/other')).statusCode).toBe(500)
      } finally {
        between.close()
        await justStarted.close()
      }
    })

    it('each shop says that it is there, and staff get the list of all', async () => {
      const answers = await both(async ({ address }) => (await app.inject(`/api/shop/${address}`)).json<object>())
      expect(answers).toEqual([{ address: 'ziwi' }, { address: 'other' }])
      expect((await app.inject('/api/admin/shops')).json()).toEqual({ shops: answers })
    })

    it('stands in the log when something fails in that shop', async () => {
      const log = logOf()
      vi.spyOn(app.get(CatalogueService, { strict: false }), 'adminProduct').mockRejectedValue(new Error('it broke'))
      const id = randomUUID()
      expect((await app.inject(`/api/admin/other/products/${id}`)).statusCode).toBe(500)
      expect(log()).toContain('GET /api/admin/other/products/:id')
      expect(log()).not.toContain(id)
    })
  })

  describe('a job', () => {
    /** A list that is running, with these works. */
    async function startList<Name extends string>(kinds: Record<Name, object>, works: Partial<Record<Name, Work>>) {
      const list = new WorkList<Name>(url, kinds)
      ends.push(async () => {
        await list.beforeApplicationShutdown()
        await list.onApplicationShutdown()
      })
      await list.start(works)
      return list
    }
    const jobs = async (name: string) =>
      (
        await pool.query<{ state: string; shop: string | null; output: object | null }>(
          `SELECT state, data->>'shop' AS shop, output FROM pgboss.job WHERE name = $1`,
          [name],
        )
      ).rows

    it(
      'of a shop is done in that shop, whoever put it there. Outside of one nobody can put it there',
      LONG,
      async () => {
        const seen: string[][] = []
        const note = (kind: string) => (id: string) => {
          seen.push([kind, shopHere().address, id])
          return Promise.resolve()
        }
        vi.spyOn(app.get(PaymentService, { strict: false }), 'sendEmail').mockImplementation(note('order'))
        vi.spyOn(app.get(OrderEmailService, { strict: false }), 'sendNote').mockImplementation(note('note'))
        const { 'send-order-email': order, 'send-note-email': ofNote } = JOBS
        const { 'send-order-email': sendsOrder, 'send-note-email': sendsNote } = jobsOf(app)
        const list = await startList<JobName>(
          { ...JOBS, 'send-order-email': order, 'send-note-email': ofNote },
          {
            'send-order-email': sendsOrder,
            'send-note-email': sendsNote,
          },
        )
        const added = await both((shop) =>
          inShop(shop, async () => {
            const [orderId, noteId] = [randomUUID(), randomUUID()]
            await database.save('', async (tx) => {
              await list.add('send-order-email', { orderId }, tx)
              await list.add('send-note-email', { noteId }, tx)
            })
            return [
              ['order', shop.address, orderId],
              ['note', shop.address, noteId],
            ]
          }),
        )
        await expect.poll(() => seen.toSorted(), SOON).toEqual(added.flat().toSorted())

        const outside = database.save('', (tx) => list.add('send-order-email', { orderId: randomUUID() }, tx))
        await expect(outside).rejects.toThrow('This work is for no shop.')
        expect(await jobs('send-order-email')).toHaveLength(2)
      },
    )

    it('of one shop waits for no other one that has fifty, and no two of a shop are done at once', LONG, async () => {
      const done: string[] = []
      let now = 0
      let most = 0
      let goOn = () => undefined as void
      const mayEnd = new Promise<void>((resolve) => (goOn = resolve))
      const name = `many-${randomUUID()}`
      const kinds = { [name]: JOBS['send-order-email'] }
      const waiting = new WorkList(url, kinds)
      const add = (shop: Shop, orderId: string) =>
        inShop(shop, () => database.save('', (tx) => waiting.add(name, { orderId }, tx)))
      const ofMany = Array.from({ length: 50 }, () => randomUUID())
      for (const id of ofMany) await add(shops.ziwi!, id)
      const ofFew = randomUUID()
      await add(shops.other!, ofFew)
      await waiting.onApplicationShutdown()

      const work: Work = async ({ orderId, shop }) => {
        if (shop === shops.ziwi!.id) {
          now += 1
          most = Math.max(most, now)
          // The first one hangs, as one does whose mail server is slow.
          await mayEnd
          now -= 1
        }
        done.push(orderId!)
      }
      await startList(kinds, { [name]: work })
      try {
        await expect.poll(() => done, SOON).toEqual([ofFew])
      } finally {
        goOn()
      }
      // One job in two seconds, as the list looks by itself, would take longer than this test has.
      await expect.poll(() => done.length, { ...SOON, timeout: 90_000 }).toBe(51)
      expect(done.toSorted()).toEqual([...ofMany, ofFew].toSorted())
      expect(most).toBe(1)
    })

    it('that comes by the clock is done in every shop', LONG, async () => {
      const old = async () => {
        for (const { id } of Object.values(shops)) {
          await pool.query(
            `INSERT INTO bag (shop_id, fingerprint, country, changed_at) VALUES ($1, 'old', 'fr', now() - interval '5 years')`,
            [id],
          )
        }
      }
      await old()
      await jobsOf(app)['delete-old-bags']({}, false)
      expect(await ofEach("bag WHERE fingerprint = 'old'")).toEqual([0, 0])

      const promised = 'promised_pieces WHERE until IS NOT NULL'
      for (const asked of [HERE, THERE])
        await letItRunOut(pool, (await atCheckout(app, [['COAT-M', 1]], asked)).opened.key)
      expect(await ofEach(promised)).toEqual([1, 1])
      await jobsOf(app)['free-what-ran-out']({}, false)
      expect(await ofEach(promised)).toEqual([0, 0])

      for (const asked of [HERE, THERE]) await buy(app, [['COAT-M', 1]], asked)
      const known = '"order" WHERE fingerprint IS NOT NULL'
      expect(await ofEach(known)).toEqual([1, 1])
      await pool.query(`UPDATE "order" SET ordered_at = now() - interval '5 years'`)
      await jobsOf(app)['forget-browsers']({}, false)
      expect(await ofEach(known)).toEqual([0, 0])
    })

    it('that fails in one shop is done in the others, fails at the end, and the log names the shop', LONG, async () => {
      const bags = app.get(BagService, { strict: false })
      const done: string[] = []
      vi.spyOn(bags, 'deleteOld').mockImplementation(() => {
        const { address } = shopHere()
        if (address === 'ziwi') return Promise.reject(new TypeError('the bags of somebody'))
        done.push(address)
        return Promise.resolve()
      })
      const log = logOf()
      const name = `nightly-${randomUUID()}`
      const list = await startList(
        { [name]: { tries: { times: 1, apart: 60 } } },
        {
          [name]: () => jobsOf(app)['delete-old-bags']({}, true),
        },
      )
      await inShop(ziwi(), () => database.save('', (tx) => list.add(name, {}, tx)))
      await expect.poll(async () => (await jobs(name))[0]?.state, SOON).toBe('failed')
      expect(done).toEqual(['other'])
      expect((await jobs(name))[0]!.output).toEqual({ code: 'TypeError' })
      expect(log()).toContain(`The job ${name} failed: TypeError, in the shop ziwi`)
      expect(log()).not.toContain('the bags of somebody')
    })

    it('that lies there without a shop is not done: it ends as failed, and the log says so', LONG, async () => {
      const log = logOf()
      const seen: unknown[] = []
      const name = `lost-${randomUUID()}`
      const work: Work = (ids) => {
        seen.push(ids)
        return Promise.resolve()
      }
      await startList({ [name]: {} }, { [name]: work })
      await pool.query('INSERT INTO pgboss.job (name, data) VALUES ($1, $2)', [name, { orderId: randomUUID() }])
      await expect.poll(async () => (await jobs(name))[0]?.state, SOON).toBe('failed')
      expect(await jobs(name)).toEqual([{ state: 'failed', shop: null, output: { code: 'NO_SHOP' } }])
      expect(seen).toEqual([])
      expect(log()).toContain(`The job ${name} failed: it names no shop`)
    })
  })

  describe('a picture', () => {
    const filesOf = async (address: string, id: string) =>
      await readdir(path.join(app.get<Config>(CONFIG).PICTURES_DIR, address, id)).catch(() => [])
    /** As staff of this shop do it. */
    async function addTo(address: string) {
      const answer = await app.inject({
        method: 'POST',
        url: `/api/admin/${address}/colours/${colours[address]!}/pictures`,
        headers: { 'content-type': 'image/png' },
        payload: await sharp({ create: { width: 800, height: 900, channels: 3, background: '#123456' } })
          .png()
          .toBuffer(),
      })
      expect(answer.statusCode, answer.body).toBe(201)
      return answer.json<{ id: string }>().id
    }
    const read = async (address: string, id: string) =>
      await Promise.all(
        ['shop', 'admin'].map(
          async (place) => (await app.inject(`/api/${place}/${address}/pictures/${id}/400.webp`)).statusCode,
        ),
      )
    const takeAway = async (address: string, id: string) =>
      (await app.inject({ method: 'DELETE', url: `/api/admin/${address}/pictures/${id}` })).statusCode

    it('is there in its own shop alone, and nobody of another shop takes it away', async () => {
      const own = await addTo('ziwi')
      const theirs = await addTo('other')
      expect([await read('ziwi', own), await read('other', theirs)]).toEqual([
        [200, 200],
        [200, 200],
      ])
      expect([await read('other', own), await read('ziwi', theirs)]).toEqual([
        [404, 404],
        [404, 404],
      ])

      expect(await takeAway('other', own)).toBe(404)
      expect(await filesOf('ziwi', own)).toHaveLength(5)
      expect(await read('ziwi', own)).toEqual([200, 200])

      expect(await takeAway('ziwi', own)).toBe(204)
      expect(await filesOf('ziwi', own)).toEqual([])
      expect(await filesOf('other', theirs)).toHaveLength(5)
      expect(await read('other', theirs)).toEqual([200, 200])
    })

    it('finds a place in the line also while another shop sends more than it has places', LONG, async () => {
      // Each of them takes a second or more.
      const slow = await sharp({ create: { width: 7000, height: 7000, channels: 3, background: '#c03030' } })
        .png()
        .toBuffer()
      const send = (address: string) =>
        app.inject({
          method: 'POST',
          url: `/api/admin/${address}/colours/${colours[address]!}/pictures`,
          headers: { 'content-type': 'image/png' },
          payload: slow,
        })
      const many = Array.from({ length: 8 }, () => send('ziwi').then(({ statusCode }) => statusCode))
      await Promise.race(many)
      expect(await send('other').then(({ statusCode }) => statusCode)).toBe(201)
      expect((await Promise.all(many)).toSorted()).toEqual([201, 201, 201, 503, 503, 503, 503, 503])
    })
  })

  it('one browser has a bag in each shop, and each shop reads its own cookie alone', async () => {
    const [here, there] = [browser(app), browser(app)]
    await here.add('COAT-M', 1, HERE)
    await there.add('COAT-M', 2, THERE)
    expect([here.cookie, there.cookie].map((cookie) => cookie.split('=')[0])).toEqual(['bag-ziwi', 'bag-other'])

    const cookies = `${here.cookie}; ${there.cookie}`
    expect(inBag(await browser(app, cookies).read(HERE))).toEqual([['COAT-M', 1]])
    expect(inBag(await browser(app, cookies).read(THERE))).toEqual([['COAT-M', 2]])
    // The cookie of the one shop opens nothing in the other, under either name.
    for (const name of ['bag-other', 'bag-ziwi']) {
      const moved = browser(app, `${name}=${here.cookie.split('=')[1]!}`)
      expect(inBag(await moved.read(THERE))).toEqual([])
    }
  })

  it('wrong tries in one shop stop nobody in the other, also with the same number', async () => {
    const [{ order }] = [await buy(app, [['COAT-M', 1]])]
    const { order: theirs } = await buy(app, [['COAT-M', 1]], THERE)
    await pool.query('UPDATE "order" SET number = $1 WHERE number = $2', [order.number, theirs.number])
    const follow = async (shop: string, email: string) => {
      const payload = { number: order.number, email }
      return (await app.inject({ method: 'POST', url: `/api/shop/${shop}/orders/follow`, payload })).statusCode
    }
    for (let at = 0; at < 5; at += 1) expect(await follow('ziwi', 'nobody@example.com')).toBe(404)
    expect(await follow('ziwi', BUYER.email)).toBe(429)
    expect(await follow('other', 'nobody@example.com')).toBe(404)
    expect(await follow('other', BUYER.email)).toBe(200)
  })

  it('the addresses for search engines are read once for each shop, and each gets its own', async () => {
    await pool.query("UPDATE colour SET address = 'their-coat' WHERE id = $1", [colours.other])
    const read = vi.spyOn(app.get(CatalogueService, { strict: false }), 'shopAddresses')
    const asked = ['ziwi', 'other', 'ziwi', 'other']
    const answers = await Promise.all(asked.map(async (shop) => (await app.inject(`/api/shop/${shop}/addresses`)).body))
    expect(read).toHaveBeenCalledTimes(2)
    for (const [at, answer] of answers.entries()) {
      expect(answer.includes('their-coat')).toBe(asked[at] === 'other')
      expect(answer.includes('coat-navy')).toBe(asked[at] === 'ziwi')
    }
  })

  it('a file with products that is being read in one shop is a 503 for another one at once, until it is done', async () => {
    const look = (shop: string) =>
      app.inject({
        method: 'POST',
        url: `/api/admin/${shop}/products/file/look`,
        headers: { 'content-type': 'text/csv' },
        payload: 'code,price_EUR\r\nCOAT-M,60.00\r\n',
      })
    const files = app.get(ProductsFileRepository, { strict: false })
    const placesOf = files.placesOf.bind(files)
    let goOn = () => undefined as void
    const isOpen = new Promise<void>((resolve) => (goOn = resolve))
    let begun = () => undefined as void
    const hasBegun = new Promise<void>((resolve) => (begun = resolve))
    vi.spyOn(files, 'placesOf').mockImplementationOnce(async (...asked) => {
      begun()
      await isOpen
      return await placesOf(...asked)
    })
    const first = look('ziwi')
    first.then(
      () => undefined,
      () => undefined,
    )
    await hasBegun
    expect((await look('ziwi')).statusCode).toBe(503)
    expect((await look('other')).statusCode).toBe(503)
    goOn()
    expect((await first).statusCode).toBe(200)
    expect((await look('other')).statusCode).toBe(200)
  })

  describe('the connections for saves', () => {
    const pages: Record<string, { address: string; page: { id: string } }> = {}
    const holding = async <Result>(work: () => Promise<Result>) => {
      const client = await pool.connect()
      try {
        await client.query('BEGIN')
        await client.query('SELECT 1 FROM product WHERE id = $1 FOR UPDATE', [pages.ziwi!.page.id])
        return await work()
      } finally {
        client.release(true)
      }
    }
    const saves = (address: string, count: number) =>
      Array.from({ length: count }, async () => {
        const from = performance.now()
        const { page } = pages[address]!
        const url = `/api/admin/${address}/products/${page.id}`
        const { statusCode } = await app.inject({ method: 'PUT', url, payload: page })
        return { statusCode, took: performance.now() - from }
      })
    beforeEach(async () => {
      for (const address of ADDRESSES) {
        const at = `/api/admin/${address}/products`
        const [{ id }] = (await app.inject(at)).json<{ products: [{ id: string }] }>().products
        pages[address] = { address, page: (await app.inject(`${at}/${id}`)).json() }
      }
    })

    it('are never all taken by one shop: 25 saves wait in it, and another one saves at once', async () => {
      let told = 0
      const many = await holding(async () => {
        const waiting = saves('ziwi', 25).map((one) => one.finally(() => (told += 1)))
        await expect.poll(async () => (await pool.query(WAITS_FOR_A_LOCK)).rowCount, SOON).toBe(10)
        const [other] = await Promise.all(saves('other', 1))
        expect({ status: other!.statusCode, told }).toEqual({ status: 200, told: 0 })
        return waiting
      })
      // One of them was the first. The product has changed for the others, or a busy computer let them stand in line too long.
      const answers = (await Promise.all(many)).map(({ statusCode }) => statusCode)
      expect(answers.filter((status) => status === 200)).toHaveLength(1)
      expect([200, 409, 503]).toEqual(expect.arrayContaining(answers))
      expect((await Promise.all(saves('ziwi', 1)))[0]!.statusCode).toBe(409)
    })

    it('keep nobody longer who stood in the line of their shop first', async () => {
      const { pools } = database as unknown as { pools: { saves: Pool } }
      const taken = await inShop(shops.other!, () =>
        Promise.all(Array.from({ length: 20 }, () => pools.saves.connect())),
      )
      try {
        const first = saves('ziwi', 10)
        await sleep(300)
        // Their places become free only when the others have waited for a connection for four seconds.
        const later = await Promise.all(saves('ziwi', 10))
        for (const { statusCode, took } of [...(await Promise.all(first)), ...later]) {
          expect(statusCode).toBe(503)
          expect(took).toBeLessThan(6_500)
        }
      } finally {
        for (const client of taken) client.release()
      }
      expect((await Promise.all(saves('ziwi', 1)))[0]!.statusCode).toBe(200)
    })
  })

  // PostgreSQL watches what a save of the sizes has read. On a small table it can take the rows of another shop for some of them.
  it('the sizes of four shops, saved at the same moment again and again, are never refused', LONG, async () => {
    const all = ['ziwi', 'other', ...['third', 'fourth']]
    for (const address of ['third', 'fourth']) await openShop(pool, address)
    for (let round = 0; round < 15; round += 1) {
      const answers = all.map(async (address) => {
        const url = `/api/admin/${address}/sizes`
        const { sizes } = (await app.inject(url)).json<{ sizes: object[] }>()
        const payload = { sizes: [...sizes, { name: `N${round}` }] }
        const answer = await app.inject({ method: 'PUT', url, payload })
        return `${answer.statusCode} ${answer.statusCode === 200 ? '' : answer.body}`
      })
      expect(await Promise.all(answers)).toEqual(all.map(() => '200 '))
    }
  })
})
