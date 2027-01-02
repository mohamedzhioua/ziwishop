import { createHash } from 'node:crypto'
import { setTimeout as sleep } from 'node:timers/promises'
import { ConsoleLogger } from '@nestjs/common'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { fillIn, secondProduct } from '../src/fill-in.js'
import type { Bag } from '../src/modules/bag/answers.js'
import { inEachCurrency, plainProduct, startApp } from './support/app.js'
import { browser, inBag } from './support/browser.js'
import { useDatabase } from './support/database.js'
import { savesDuring, whileItWaits } from './support/meeting.js'

const EMPTY = {
  lines: [],
  pieces: 0,
  subtotal: { amount: 0, currency: 'EUR' },
  delivery: null,
  total: null,
  noCheckout: [],
  mainLanguage: 'en',
  inMainLanguage: [],
}
const BEING_SAVED = { type: '/problems/being-saved', status: 503 }
const refused = (...fields: [field: string, code: string][]) => ({
  type: '/problems/refused',
  status: 409,
  fields: fields.map(([field, code]) => ({ field, code })),
})
/** A cookie as the API makes them. No two tests have the same one. */
let made = 0
const someCookie = () => `bag-ziwi=${String((made += 1)).padStart(43, 'x')}`
const fingerprint = (cookie: string) => createHash('sha256').update(cookie.slice('bag-ziwi='.length)).digest('hex')

describe('the bag', { tags: ['database'] }, () => {
  const { url, pool } = useDatabase()
  let app: NestFastifyApplication
  let buyer: ReturnType<typeof browser>

  const count = async (table: string) => (await pool.query(`SELECT 1 FROM ${table}`)).rowCount
  const setPieces = (code: string, pieces: number) =>
    pool.query(`UPDATE stock SET pieces = $2 WHERE variant_id = (SELECT id FROM variant WHERE code = $1)`, [
      code,
      pieces,
    ])
  const setForSale = (code: string, forSale: boolean) =>
    pool.query('UPDATE variant SET for_sale = $2 WHERE code = $1', [code, forSale])
  const setShown = (name: string, isShown: boolean) =>
    pool.query(
      `UPDATE product SET is_shown = $2 WHERE id = (SELECT product_id FROM product_text WHERE name = $1 AND language = 'en')`,
      [name, isShown],
    )

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: url })
    const variants = ['XS', 'S', 'M', 'L'].map((size, at) => ({
      size,
      code: `COAT-${size}`,
      prices: inEachCurrency(5900 + at),
    }))
    await fillIn(app, plainProduct('Coat', { colours: [{ texts: { en: { name: 'Navy' } }, variants }] }), 50)
    await fillIn(app, plainProduct('Scarf'), 50)
    await fillIn(app, secondProduct, 50)
  })
  beforeEach(() => {
    buyer = browser(app)
  })
  afterAll(() => app.close())

  describe('of one browser', () => {
    it('shows size, colour, number and price of what was put in, and what the pieces cost together', async () => {
      const answer = await buyer.add('COAT-M', 2)
      expect(answer.statusCode, answer.body).toBe(200)

      await buyer.add('SCARF-NAVY-M')
      const bag = await buyer.read()
      expect(bag).toEqual({
        lines: [
          {
            code: 'COAT-M',
            name: 'Coat',
            colour: 'Navy',
            size: 'M',
            address: 'coat-navy',
            picture: {
              path: expect.stringMatching(/^\/api\/shop\/ziwi\/pictures\/[0-9a-f-]{36}$/) as string,
              width: 800,
              height: 1000,
              text: 'Coat – Navy',
            },
            pieces: 2,
            price: { amount: 5902, currency: 'EUR' },
            problem: null,
          },
          expect.objectContaining({ code: 'SCARF-NAVY-M', name: 'Scarf', pieces: 1 }),
        ],
        pieces: 3,
        subtotal: { amount: 2 * 5902 + 5900, currency: 'EUR' },
        // Nobody has said yet what France asks for a delivery, and it has no way to pay (`country-rules.test`).
        delivery: null,
        total: null,
        noCheckout: ['no-delivery', 'no-way-to-pay'],
        mainLanguage: 'en',
        inMainLanguage: [],
      })
    })

    it('speaks the language of the page, and says which texts are missing in it', async () => {
      await buyer.add('KAFTAN-WHITE-S')

      expect((await buyer.read({ language: 'ar' })).lines[0]).toMatchObject({ name: 'قفطان', colour: 'أبيض' })
      expect(await buyer.read({ language: 'fr' })).toMatchObject({
        lines: [{ name: 'Kaftan قفطان', colour: 'White', picture: { text: 'Kaftan قفطان – White' } }],
        inMainLanguage: ['/lines/0/name', '/lines/0/colour', '/lines/0/picture/text'],
      })
    })

    it('adds to a line that is there, sets its number, and takes it out', async () => {
      await buyer.add('COAT-M', 2)
      await buyer.add('COAT-S')
      // The same variant once more: the line keeps its place.
      expect(inBag((await buyer.add('COAT-M', 3)).json())).toEqual([
        ['COAT-M', 5],
        ['COAT-S', 1],
      ])
      expect(inBag((await buyer.set('COAT-M', 4)).json())).toEqual([
        ['COAT-M', 4],
        ['COAT-S', 1],
      ])
      // Sent a second time after a lost answer, it changes nothing.
      expect(inBag((await buyer.set('COAT-M', 4)).json())).toContainEqual(['COAT-M', 4])
      expect(inBag((await buyer.set('COAT-M', 0)).json())).toEqual([['COAT-S', 1]])
      expect(inBag((await buyer.set('COAT-M', 0)).json())).toEqual([['COAT-S', 1]])
      expect((await buyer.set('COAT-S', 0)).json()).toEqual(EMPTY)
      expect(await buyer.read()).toEqual(EMPTY)
    })

    it('is found by a cookie that no script reads and no other site sends, for 30 days from the last change', async () => {
      const first = await buyer.add('COAT-M')
      expect(first.headers['set-cookie']).toMatch(
        /^bag-ziwi=[\w-]{43}; Max-Age=2592000; Path=\/api\/shop; HttpOnly; SameSite=Lax$/,
      )
      // A change brings the same one again, with new days. A look does not.
      expect((await buyer.set('COAT-M', 2)).headers['set-cookie']).toBe(first.headers['set-cookie'])
      expect((await buyer.ask('GET', '')).headers['set-cookie']).toBeUndefined()
    })

    it('counts its 30 days from the last change that was kept. A look and a refused change bring none', async () => {
      await buyer.add('COAT-M')
      const own = [fingerprint(buyer.cookie)]
      const isNew = async () => {
        const bag = `SELECT changed_at > now() - interval '1 day' AS is_new FROM bag WHERE fingerprint = $1`
        return (await pool.query<{ is_new: boolean }>(bag, own)).rows.map(({ is_new }) => is_new)
      }
      for (const change of [() => buyer.set('COAT-M', 2), () => buyer.add('COAT-M'), () => buyer.set('COAT-M', 0)]) {
        await pool.query(`UPDATE bag SET changed_at = now() - interval '29 days' WHERE fingerprint = $1`, own)
        await buyer.read()
        expect((await buyer.add('COAT-M', 10 + 1)).statusCode).toBe(409)
        expect(await isNew()).toEqual([false])

        expect((await change()).statusCode).toBe(200)
        expect(await isNew()).toEqual([true])
      }
    })

    it('has a cookie for https alone where the shop has such an address, and no other address can set it', async () => {
      const shop = await startApp({ DATABASE_URL: url, SHOP_URL: 'https://shop.example' })
      try {
        const secure = browser(shop)
        const answer = await secure.add('COAT-M')
        // A browser takes a name that begins with `__Host-` only with these three, and never from a sister address.
        expect(answer.headers['set-cookie']).toMatch(
          /^__Host-bag-ziwi=[\w-]{43}; Max-Age=2592000; Path=\/; HttpOnly; SameSite=Lax; Secure$/,
        )
        expect(inBag(await secure.read())).toEqual([['COAT-M', 1]])

        // A sister address can set `bag-ziwi`. Alone it is no cookie of ours, and beside ours it does not count.
        await buyer.add('COAT-S')
        expect((await browser(shop, buyer.cookie).read()).lines).toEqual([])
        expect(inBag(await browser(shop, `${buyer.cookie}; ${secure.cookie}`).read())).toEqual([['COAT-M', 1]])
        const fresh = browser(shop, buyer.cookie)
        await fresh.add('COAT-L')
        expect(fresh.cookie).toMatch(/^__Host-bag-ziwi=/)
        expect(inBag(await fresh.read())).toEqual([['COAT-L', 1]])
        // And with http only `bag` counts.
        expect((await browser(app, secure.cookie).read()).lines).toEqual([])
      } finally {
        await shop.close()
      }
    })

    it('is empty in every other browser, and the database keeps only the fingerprint of the cookie', async () => {
      await buyer.add('COAT-M')
      const other = browser(app)
      expect(await other.read()).toEqual(EMPTY)
      await other.add('COAT-S', 2)
      expect(inBag(await other.read())).toEqual([['COAT-S', 2]])
      expect(inBag(await buyer.read())).toEqual([['COAT-M', 1]])
      expect(await browser(app, someCookie()).read()).toEqual(EMPTY)

      const { rows } = await pool.query<{ fingerprint: string }>('SELECT fingerprint FROM bag')
      expect(rows.map((bag) => bag.fingerprint)).toContain(fingerprint(buyer.cookie))
      // Whoever reads the database has nothing to send in place of the cookie.
      expect(await browser(app, `bag-ziwi=${fingerprint(buyer.cookie)}`).read()).toEqual(EMPTY)
      expect(JSON.stringify(rows)).not.toContain(buyer.cookie.slice('bag-ziwi='.length))
    })

    it('is found among other cookies, and a cookie that the API never made gets a new one', async () => {
      await buyer.add('COAT-M')
      const amongOthers = browser(app, `country=tn-ar; xbag=1; ${buyer.cookie}; more=2`)
      expect(inBag(await amongOthers.read())).toEqual([['COAT-M', 1]])

      const wrong = browser(app, 'bag-ziwi=1')
      expect((await wrong.add('COAT-M')).statusCode).toBe(200)
      expect(wrong.cookie).toMatch(/^bag-ziwi=[\w-]{43}$/)
    })

    it('is another one in each country, with one cookie, and nothing moves between them', async () => {
      await buyer.add('COAT-M', 2, { country: 'fr' })
      const { cookie } = buyer
      expect((await buyer.read({ country: 'tn' })).lines).toEqual([])
      await buyer.add('COAT-S', 1, { country: 'tn' })
      expect(buyer.cookie).toBe(cookie)

      expect(await buyer.read({ country: 'tn' })).toMatchObject({
        lines: [{ code: 'COAT-S', price: { amount: 5901 * 30, currency: 'TND' } }],
        subtotal: { amount: 5901 * 30, currency: 'TND' },
      })
      expect(await buyer.read({ country: 'fr' })).toMatchObject({
        lines: [{ code: 'COAT-M', pieces: 2 }],
        subtotal: { amount: 2 * 5902, currency: 'EUR' },
      })
    })
  })

  describe('takes', () => {
    it('10 pieces of a variant and not 11, however they come', async () => {
      const elevenOf = refused(['/pieces', 'too-large'])
      expect((await buyer.add('COAT-M', 11)).json()).toMatchObject(elevenOf)
      expect((await buyer.add('COAT-M', 10)).statusCode).toBe(200)
      expect((await buyer.add('COAT-M', 1)).json()).toMatchObject(elevenOf)
      expect((await buyer.set('COAT-M', 11)).json()).toMatchObject(elevenOf)
      expect((await buyer.set('COAT-M', 2 ** 31)).statusCode).toBe(400)

      expect(inBag(await buyer.read())).toEqual([['COAT-M', 10]])
    })

    it('30 pieces in all and not 31. The empty field says: it is the whole bag', async () => {
      for (const code of ['COAT-S', 'COAT-M', 'COAT-L']) expect((await buyer.add(code, 10)).statusCode).toBe(200)
      const thirtyOne = refused(['', 'too-large'])
      expect((await buyer.add('COAT-XS')).json()).toMatchObject(thirtyOne)
      expect((await buyer.set('COAT-XS', 1)).json()).toMatchObject(thirtyOne)
      expect(await buyer.read()).toMatchObject({ pieces: 30, lines: [{}, {}, {}] })

      // The bag of another country has room of its own.
      expect((await buyer.add('COAT-XS', 1, { country: 'gb' })).statusCode).toBe(200)
      await buyer.set('COAT-S', 9)
      expect((await buyer.add('COAT-XS')).json()).toMatchObject({ pieces: 30 })
    })

    it('only what is sold in this country and has so many free pieces', async () => {
      await pool.query(
        `DELETE FROM price WHERE currency = 'TND' AND variant_id = (SELECT id FROM variant WHERE code = 'KAFTAN-WHITE-M')`,
      )
      await setPieces('COAT-L', 3)
      await pool.query(
        `UPDATE stock SET promised = 1 WHERE variant_id = (SELECT id FROM variant WHERE code = 'COAT-L')`,
      )
      try {
        expect((await buyer.add('NO-SUCH-CODE')).json()).toMatchObject(refused(['/code', 'unknown']))
        expect((await buyer.add('KAFTAN-WHITE-M', 1, { country: 'tn' })).json()).toMatchObject(
          refused(['/code', 'unknown']),
        )
        expect((await buyer.add('KAFTAN-WHITE-M', 1, { country: 'fr' })).statusCode).toBe(200)

        // Three lie there, and one is promised to somebody.
        expect((await buyer.add('COAT-L', 3)).json()).toMatchObject(refused(['/pieces', 'not-enough']))
        expect((await buyer.add('COAT-L', 2)).statusCode).toBe(200)
        expect((await buyer.add('COAT-L', 1)).json()).toMatchObject(refused(['/pieces', 'not-enough']))
        expect((await buyer.set('COAT-L', 3)).json()).toMatchObject(refused(['/pieces', 'not-enough']))
      } finally {
        await pool.query(
          `UPDATE stock SET promised = 0, pieces = 50 WHERE variant_id = (SELECT id FROM variant WHERE code = 'COAT-L')`,
        )
      }
    })

    it('nothing that is not well formed, and nothing that a form on another page can send', async () => {
      const before = await count('bag')
      const wrong = async (payload: object) => (await buyer.ask('POST', '/lines', {}, payload)).json<object>()
      expect(await wrong({})).toMatchObject({
        type: '/problems/wrong-value',
        fields: [
          { field: '/code', code: 'missing' },
          { field: '/pieces', code: 'missing' },
        ],
      })
      expect(await wrong({ code: 'COAT-M', pieces: 0 })).toMatchObject({
        fields: [{ field: '/pieces', code: 'too-small' }],
      })
      expect((await buyer.set('COAT-M', -1)).json()).toMatchObject({
        fields: [{ field: '/pieces', code: 'too-small' }],
      })
      expect((await buyer.set('COAT-M', 1.5)).json()).toMatchObject({
        fields: [{ field: '/pieces', code: 'not-a-whole-number' }],
      })
      const forms = {
        'application/x-www-form-urlencoded': 'code=COAT-M&pieces=1',
        'text/plain': '{"code":"COAT-M","pieces":1}',
        'multipart/form-data; boundary=x': '--x\r\nContent-Disposition: form-data; name="code"\r\n\r\nCOAT-M\r\n--x--',
      }
      for (const [type, payload] of Object.entries(forms)) {
        const answer = await app.inject({
          method: 'POST',
          url: '/api/shop/ziwi/bag/lines?country=fr&language=en',
          headers: { 'content-type': type },
          payload,
        })
        expect(answer.statusCode, type).toBe(415)
        expect(answer.json(), type).toMatchObject({ type: 'about:blank', status: 415 })
      }
      // Whoever was refused has no bag, and no cookie.
      expect((await buyer.add('NO-SUCH-CODE')).statusCode).toBe(409)
      expect((await buyer.add('COAT-M', 11)).statusCode).toBe(409)
      expect((await buyer.set('COAT-M', 0)).json()).toEqual(EMPTY)
      expect(buyer.cookie).toBe('')
      expect(await count('bag')).toBe(before)
    })
  })

  it('says the same of a code that is not shown yet as of one that nobody has', async () => {
    await buyer.add('SCARF-NAVY-M')
    await setShown('Coat', false)
    try {
      const answersFor = async (code: string) => {
        const newcomer = browser(app, someCookie())
        const answers = [
          await buyer.add(code),
          await buyer.add(code, 11),
          await buyer.set(code, 1),
          await buyer.set(code, 11),
          await buyer.set(code, 0),
          await newcomer.set(code, 0),
          await browser(app).set(code, 0),
        ]
        return answers.map(({ statusCode, headers, body }) => {
          // The moment and the name of a new cookie are never the same.
          return { statusCode, body, headers: { ...headers, date: '', 'set-cookie': 'set-cookie' in headers } }
        })
      }
      const [hidden, nobodys] = [await answersFor('COAT-M'), await answersFor('NOBODY-M')]
      expect(hidden).toEqual(nobodys)
      expect(hidden.map(({ statusCode }) => statusCode)).toEqual([409, 409, 409, 409, 200, 200, 200])
      for (const { body } of hidden.slice(0, 4)) expect(JSON.parse(body)).toMatchObject(refused(['/code', 'unknown']))
      expect(inBag(JSON.parse(hidden[4]!.body) as Bag)).toEqual([['SCARF-NAVY-M', 1]])
    } finally {
      await setShown('Coat', true)
    }
  })

  describe('names and does not count', () => {
    beforeEach(async () => {
      await buyer.add('COAT-M', 3)
      await buyer.add('SCARF-NAVY-M', 2)
    })

    it('a size that is sold out since then', async () => {
      await setPieces('COAT-M', 0)
      try {
        expect(await buyer.read()).toMatchObject({
          lines: [
            { code: 'COAT-M', pieces: 3, problem: 'sold-out', address: 'coat-navy', price: { amount: 5902 } },
            { code: 'SCARF-NAVY-M', problem: null },
          ],
          pieces: 2,
          subtotal: { amount: 2 * 5900 },
        })
      } finally {
        await setPieces('COAT-M', 50)
      }
      expect(await buyer.read()).toMatchObject({ pieces: 5 })
    })

    it('one of which fewer pieces are free than the bag has. Fewer of them can be bought', async () => {
      await setPieces('COAT-M', 1)
      try {
        expect(await buyer.read()).toMatchObject({
          lines: [{ code: 'COAT-M', problem: 'not-enough' }, { problem: null }],
          pieces: 2,
        })
        // Less is always possible, also when it is still too much.
        expect((await buyer.set('COAT-M', 2)).json<Bag>().lines[0]!.problem).toBe('not-enough')
        expect((await buyer.set('COAT-M', 1)).json()).toMatchObject({ lines: [{ problem: null }, {}], pieces: 3 })
      } finally {
        await setPieces('COAT-M', 50)
      }
    })

    it.each<[string, () => Promise<unknown>, () => Promise<unknown>, address: string | null]>([
      ['is no longer sold', () => setForSale('COAT-M', false), () => setForSale('COAT-M', true), 'coat-navy'],
      ['belongs to a hidden product', () => setShown('Coat', false), () => setShown('Coat', true), null],
    ])('one that %s. It can be taken out, but not get more', async (_, away, back, address) => {
      await away()
      try {
        expect(await buyer.read()).toMatchObject({
          lines: [
            { code: 'COAT-M', name: 'Coat', colour: 'Navy', size: 'M', address, price: null, problem: 'not-sold' },
            { code: 'SCARF-NAVY-M', problem: null },
          ],
          pieces: 2,
          subtotal: { amount: 2 * 5900 },
        })
        expect((await buyer.add('COAT-M')).json()).toMatchObject(refused(['/code', 'unknown']))
        expect((await buyer.set('COAT-M', 2)).statusCode).toBe(200)
        expect(inBag((await buyer.set('COAT-M', 0)).json())).toEqual([['SCARF-NAVY-M', 2]])
      } finally {
        await back()
      }
    })

    it('and takes each price from the moment of the question', async () => {
      const { rows } = await pool.query<{ id: string }>(
        `INSERT INTO price (variant_id, amount, currency, holds_from)
         SELECT id, 7100, 'EUR', $1 FROM variant WHERE code = 'COAT-M' RETURNING id`,
        [new Date()],
      )
      try {
        expect(await buyer.read()).toMatchObject({
          lines: [{ price: { amount: 7100 } }, {}],
          subtotal: { amount: 3 * 7100 + 2 * 5900 },
        })
      } finally {
        await pool.query('DELETE FROM price WHERE id = $1', [rows[0]!.id])
      }
    })
  })

  describe('at the same moment', () => {
    /** Two that are sent at once do not meet by themselves. So somebody holds the bag until both wait for it. */
    const holdsBag = (cookie: string) => `SELECT 1 FROM bag WHERE fingerprint = '${fingerprint(cookie)}' FOR UPDATE`

    it('two adds of one browser lose no piece and make one line', async () => {
      await buyer.add('COAT-S')
      const add = () => buyer.add('COAT-M', 2)
      const answers = await savesDuring(pool, holdsBag(buyer.cookie), [add, add], 'ROLLBACK')

      expect(answers.map(({ statusCode }) => statusCode)).toEqual([200, 200])
      expect(inBag(await buyer.read())).toEqual([
        ['COAT-S', 1],
        ['COAT-M', 4],
      ])
    })

    it('two adds that are too much together: one is kept, the other is refused', async () => {
      await buyer.add('COAT-S')
      const add = () => buyer.add('COAT-M', 6)
      const answers = await savesDuring(pool, holdsBag(buyer.cookie), [add, add], 'ROLLBACK')

      expect(answers.map(({ statusCode }) => statusCode)).toEqual([200, 409])
      expect(answers[1]!.json()).toMatchObject(refused(['/pieces', 'too-large']))
      expect(inBag(await buyer.read())).toContainEqual(['COAT-M', 6])
    })

    it('two first adds, when this cookie has no bag here yet, share one', async () => {
      const newcomer = browser(app, someCookie())
      // Somebody makes this very bag, and gives it up when both wait for that.
      const making = `INSERT INTO bag (fingerprint, country) VALUES ('${fingerprint(newcomer.cookie)}', 'fr')`
      const first = () => newcomer.add('COAT-M')
      const answers = await savesDuring(pool, making, [first, first, () => newcomer.add('COAT-S')], 'ROLLBACK')

      expect(answers.map(({ statusCode }) => statusCode)).toEqual([200, 200, 200])
      expect(inBag(await newcomer.read()).sort()).toEqual([
        ['COAT-M', 2],
        ['COAT-S', 1],
      ])
    })

    it('two first adds without any cookie make two bags, and each answer brings the cookie of its own', async () => {
      const [one, two] = [browser(app), browser(app)]
      await Promise.all([one.add('COAT-M'), two.add('COAT-S')])

      expect(one.cookie).not.toBe(two.cookie)
      expect(inBag(await one.read())).toEqual([['COAT-M', 1]])
      expect(inBag(await two.read())).toEqual([['COAT-S', 1]])
    })

    it('an add while a file holds that variant is told so at once, and the shop still answers', async () => {
      await buyer.add('COAT-S')
      const owner = browser(app)
      await owner.add('COAT-M', 3)
      const file = 'code,for_sale,pieces,pieces_new\r\nCOAT-M,no,50,40\r\n'
      const send = (address: string) =>
        app.inject({
          method: 'POST',
          url: `/api/admin/ziwi/products/file${address}`,
          headers: { 'content-type': 'text/csv' },
          payload: file,
        })
      const { seen } = (await send('/look')).json<{ seen: string }>()
      // The file takes the stock lines at its end. Held there, it holds the variant all the while.
      const stockLine = `SELECT 1 FROM stock WHERE variant_id = (SELECT id FROM variant WHERE code = 'COAT-M') FOR UPDATE`
      const atOnce = async <Answer>(answer: PromiseLike<Answer>) =>
        await Promise.race([answer, sleep(3_000, 'still waiting' as const)])

      const saving = whileItWaits(
        pool,
        stockLine,
        () => send(`?seen=${seen}`),
        async () => {
          // More of them than there are connections: none is left when they wait.
          const adds = await atOnce(Promise.all(Array.from({ length: 24 }, () => browser(app).add('COAT-M'))))
          expect(adds).not.toBe('still waiting')
          if (adds === 'still waiting') return
          for (const answer of adds) {
            expect(answer.json()).toMatchObject(BEING_SAVED)
            expect(answer.headers['set-cookie']).toBeUndefined()
          }
          const others = await atOnce(
            Promise.all([
              app.inject('/api/shop/ziwi/products?country=fr&language=en'),
              buyer.ask('GET', ''),
              buyer.add('SCARF-NAVY-M'),
            ]),
          )
          expect(others === 'still waiting' ? others : others.map(({ statusCode }) => statusCode)).toEqual([
            200, 200, 200,
          ])
          // Whoever has a line of it already needs no hold: only its number changes, or it goes.
          const numbers = async () => {
            const answers = [await owner.set('COAT-M', 4), await owner.set('COAT-M', 2), await owner.set('COAT-M', 0)]
            return answers.map(({ statusCode }) => statusCode)
          }
          expect(await atOnce(numbers())).toEqual([200, 200, 200])
        },
      )
      try {
        const saved = await saving
        expect(saved.statusCode, saved.body).toBe(200)
        expect((await buyer.add('COAT-M')).json()).toMatchObject(refused(['/code', 'unknown']))
      } finally {
        await setForSale('COAT-M', true)
        await setPieces('COAT-M', 50)
      }
    })
  })

  it('the tables themselves refuse a second bag of one cookie in one country, and a line without a piece', async () => {
    const { rows } = await pool.query<{ id: string }>(
      `INSERT INTO bag (fingerprint, country) VALUES ('one', 'fr'), ('one', 'tn') RETURNING id`,
    )
    const second = pool.query(`INSERT INTO bag (fingerprint, country) VALUES ('one', 'fr')`)
    await expect(second).rejects.toMatchObject({ code: '23505', constraint: 'bag_shop_id_fingerprint_country_key' })

    const none = pool.query(`INSERT INTO bag_line (bag_id, variant_id, pieces) SELECT $1, id, 0 FROM variant`, [
      rows[0]!.id,
    ])
    await expect(none).rejects.toMatchObject({
      code: '23514',
      constraint: expect.stringContaining('bag_line_pieces') as string,
    })
  })

  it('no answer about a bag is kept by anybody, also not a refusal', async () => {
    const answers = [
      await buyer.ask('GET', ''),
      await buyer.add('COAT-M'),
      await buyer.set('COAT-M', 2),
      await buyer.ask('GET', ''),
      await buyer.add('NO-SUCH-CODE'),
      await buyer.add('COAT-M', -1),
      await app.inject({ url: '/api/shop/ziwi/bag?country=xx&language=en', headers: { cookie: buyer.cookie } }),
    ]
    expect(answers.map(({ statusCode }) => statusCode)).toEqual([200, 200, 200, 200, 409, 400, 400])
    expect(answers.map(({ headers }) => headers['cache-control'])).toEqual(answers.map(() => 'no-store'))
  })

  describe('in the log', () => {
    /** What an API writes into its log while the database refuses the number 7 because of `rule`. */
    async function logOf(api: NestFastifyApplication, rule: string, from = buyer) {
      const written: string[] = []
      const keep = (chunk: unknown) => written.push(String(chunk)) > 0
      const spies = [
        vi.spyOn(process.stdout, 'write').mockImplementation(keep),
        vi.spyOn(process.stderr, 'write').mockImplementation(keep),
      ]
      await pool.query(`ALTER TABLE bag_line ADD CONSTRAINT never_seven CHECK (${rule})`)
      api.useLogger(new ConsoleLogger())
      try {
        const failed = await browser(api, from.cookie).set('COAT-M', 7)
        expect(failed.statusCode).toBe(500)
        return { log: written.join(''), body: failed.body }
      } finally {
        api.useLogger(false)
        for (const spy of spies) spy.mockRestore()
        await pool.query('ALTER TABLE bag_line DROP CONSTRAINT never_seven')
      }
    }

    it('and in an answer stands neither the id of a bag nor its cookie, also when the database repeats the row', async () => {
      const added = await buyer.add('COAT-M')
      const { rows } = await pool.query<{ id: string }>('SELECT id FROM bag WHERE fingerprint = $1', [
        fingerprint(buyer.cookie),
      ])
      const { log, body } = await logOf(app, 'pieces <> 7')
      expect(log).toContain('never_seven')
      for (const secret of [rows[0]!.id, fingerprint(buyer.cookie), buyer.cookie.slice('bag-ziwi='.length)]) {
        expect(log).not.toContain(secret)
        expect(body).not.toContain(secret)
        expect(added.body).not.toContain(secret)
      }
    })

    it('stands what broke, at which route and where in our code, and not what was typed', async () => {
      await buyer.add('COAT-M')
      const limit = Error.stackTraceLimit
      // What Node begins with. The first ten places are all in Prisma.
      Error.stackTraceLimit = 10
      const api = await startApp({ DATABASE_URL: url })
      try {
        const { log } = await logOf(api, 'pieces <> 7')
        expect(log).toContain('new row for relation "bag_line" violates check constraint "never_seven"')
        expect(log).toContain('23514')
        expect(log).toContain('PUT /api/shop/ziwi/bag/lines')
        expect(log).not.toContain('country=fr')
        expect(log).toMatch(/at .*bag\.repository/)
      } finally {
        await api.close()
        Error.stackTraceLimit = limit
      }
    })

    it('stands no message of PostgreSQL that repeats a value, only its code', async () => {
      await buyer.add('COAT-M')
      // invalid input syntax for type integer: "typed 7"
      const { log } = await logOf(app, `pieces <> 7 OR CAST('typed ' || pieces AS int) > 0`)
      expect(log).toContain('22P02')
      expect(log).not.toContain('typed 7')
    })
  })
})

describe('the bag, without a database', () => {
  it('of a browser without the cookie is empty, and nobody asks the database', async () => {
    const app = await startApp({ DATABASE_URL: 'postgresql://ziwi:ziwi@127.0.0.1:1/ziwi' })
    try {
      expect(await browser(app).read()).toEqual(EMPTY)
      expect((await browser(app).set('COAT-M', 0)).json()).toEqual(EMPTY)
      // With one it has to ask. So this address is really one where nobody answers.
      expect((await browser(app, someCookie()).ask('GET', '')).statusCode).toBe(500)
    } finally {
      await app.close()
    }
  })
})
