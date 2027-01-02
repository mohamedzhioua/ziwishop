import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, aroundAll, beforeAll, describe, expect, it } from 'vitest'
import { COUNTRIES, type Country } from '../../src/countries.js'
import { jobsOf } from '../../src/jobs.js'
import { JOBS } from '../../src/known-jobs.js'
import { LANGUAGES, type Language } from '../../src/languages.js'
import type { Order } from '../../src/modules/order/answers.js'
import { WorkList } from '../../src/work-list.js'
import { valuesIn } from '../support/all-rows.js'
import { startApp } from '../support/app.js'
import { browser } from '../support/browser.js'
import { useDatabase } from '../support/database.js'
import { fillShop, pricesOf, type Made } from '../support/full-shop.js'
import { mailReceiver, opened, type MailReceiver } from '../support/mail-receiver.js'
import { withoutHurry } from '../support/meeting.js'
import { BUYER, payingIn, press, purchaseOf } from '../support/purchase.js'
import { openShop } from '../support/shops.js'

/** Both sell a coat at the same address, with the same codes, in the same category. Names and prices are their own. */
const SHOPS: [Made, Made] = [
  { address: 'ziwi', word: 'alpha', coins: 310_100 },
  { address: 'other', word: 'omega', coins: 770_700 },
]
const PAGE = 'the-coat'
const CODES = ['COAT-0', 'COAT-1']
const countries = Object.keys(COUNTRIES) as Country[]
const places = countries.flatMap((country) => LANGUAGES.map((language) => ({ country, language })))
type Place = (typeof places)[number]

describe('two shops that sell a product at the same address (needs R9)', { tags: ['database'] }, () => {
  const { url, pool } = useDatabase({ isInShop: false })
  let receiver: MailReceiver
  let app: NestFastifyApplication
  let list: WorkList | undefined

  // How long a save may take is another test. Here a busy computer changes no answer.
  aroundAll((run) => withoutHurry(run))
  beforeAll(async () => {
    receiver = await mailReceiver()
    app = await startApp({ DATABASE_URL: url, MAIL_URL: receiver.url, MAIL_FROM: 'ZIWI <orders@shop.example>' })
    await openShop(pool, 'other')
    for (const shop of SHOPS) await fillShop(app, pool, shop)
    for (const table of ['colour', 'category', 'collection']) {
      const where = { colour: 'true', category: 'parent_id IS NOT NULL', collection: 'true' }[table]!
      await pool.query(`UPDATE ${table} SET address = $1 WHERE ${where}`, [PAGE])
    }
    await pool.query("UPDATE variant SET code = 'COAT-' || right(code, 1)")
  }, 240_000)
  afterAll(async () => {
    await list?.beforeApplicationShutdown()
    await list?.onApplicationShutdown()
    await app.close()
    await receiver.close()
  })

  const otherThan = (shop: Made) => SHOPS.find((one) => one !== shop)!

  /** It names this shop, in this language, and nothing in it is of the other one: no word, and no sum. */
  function expectOwn(what: string, answer: unknown, shop: Made, language: Language, currency?: 'TND' | 'EUR' | 'GBP') {
    const [text, { word, coins }] = [JSON.stringify(answer), otherThan(shop)]
    expect(text, what).toContain(`${shop.word} `)
    expect(text, what).toMatch(new RegExp(`${shop.word} [a-z]+ ${language}`))
    expect(text, what).not.toContain(word)
    const sums = new Set(valuesIn(answer))
    for (const at of [0, 1]) {
      for (const sum of Object.values(pricesOf({ coins }, at))) expect(sums, what).not.toContain(sum)
    }
    if (currency) expect(sums, what).toContain(pricesOf(shop)[currency])
  }

  /** All that a buyer reads of a shop, in one country and one language, with one piece in the bag. */
  async function visit(shop: Made, { country, language }: Place) {
    const read = async (path: string) => {
      const answer = await app.inject(`/api/shop/${shop.address}/${path}?country=${country}&language=${language}`)
      expect(answer.statusCode, `${path} ${answer.body}`).toBe(200)
      return answer.json<object>()
    }
    const { currency } = COUNTRIES[country]
    const lists = ['products', 'new', `categories/${PAGE}`, `collections/${PAGE}`, `products/${PAGE}`]
    const answers: Record<string, object> = {}
    for (const path of lists) {
      answers[path] = await read(path)
      expectOwn(`${path} in ${country}, ${language}`, answers[path], shop, language, currency)
    }
    answers.frame = await read('frame')
    expectOwn('the frame', answers.frame, shop, language)

    const buyer = browser(app)
    const asked = { country, language, shop: shop.address }
    expect((await buyer.add(CODES[0]!, 1, asked)).statusCode).toBe(200)
    const bag = await buyer.read(asked)
    expect(bag.lines.map(({ code }) => code)).toEqual([CODES[0]])
    expectOwn(`the bag in ${country}, ${language}`, bag, shop, language, currency)
    answers.bag = bag
    return { answers, buyer, asked }
  }

  it('each list, page and bag names only its own, in every country and language, one after the other', async () => {
    for (const place of places) for (const shop of SHOPS) await visit(shop, place)
  }, 240_000)

  it('and all at the same time, with the same answers', async () => {
    const all = places.flatMap((place) => SHOPS.map((shop) => [shop, place] as const))
    const inTurn = []
    for (const [shop, place] of all) inTurn.push((await visit(shop, place)).answers)
    for (let round = 0; round < 3; round += 1) {
      const atOnce = await Promise.all(all.map(async ([shop, place]) => (await visit(shop, place)).answers))
      expect(atOnce).toEqual(inTurn)
    }
  }, 240_000)

  it('each order is of its own shop, and its e-mail names nothing of the other one', async () => {
    const buyAt = async (shop: Made, place: Place) => {
      const { buyer, asked } = await visit(shop, place)
      const typed = { ...BUYER, email: `${shop.word}@example.com`, name: `${shop.word} buyer` }
      const answer = await press(app, buyer, { ...purchaseOf(await buyer.opened(asked)), ...typed }, asked)
      expect(answer.statusCode, answer.body).toBe(200)
      const order = answer.json<Order>()
      expectOwn('the order', order, shop, place.language, COUNTRIES[place.country].currency)
      return order.number
    }
    const numbers: Record<string, string[]> = { ziwi: [], other: [] }
    for (const place of places) {
      await payingIn(place.country, async () => {
        const both = await Promise.all(SHOPS.map((shop) => buyAt(shop, place)))
        SHOPS.forEach(({ address }, at) => numbers[address]!.push(both[at]!))
      })
    }

    list = new WorkList(url, JOBS)
    await list.start(jobsOf(app))
    // Of each shop these orders, and the two and the note that `fillShop` left. The cancelled one is never confirmed.
    const mine = ({ word }: Made) => receiver.received.filter(({ to }) => to.includes(`${word}@example.com`))
    await expect
      .poll(() => SHOPS.map((shop) => mine(shop).length), { timeout: 180_000, interval: 250 })
      .toEqual([places.length + 3, places.length + 3])
    expect(receiver.received).toHaveLength(2 * (places.length + 3))

    for (const shop of SHOPS) {
      const [{ word }, theirs] = [otherThan(shop), numbers[otherThan(shop).address]!]
      const all = mine(shop).map((mail) => opened(mail))
      for (const { header, html, text } of all) {
        for (const part of [header('subject').join(), header('to').join(), html, text]) {
          expect(part).not.toContain(word)
          for (const number of theirs) expect(part).not.toContain(number)
        }
        expect(html).toContain(`${shop.word} `)
      }
      for (const number of numbers[shop.address]!) {
        expect(all.filter(({ html }) => html.includes(number))).toHaveLength(1)
      }
    }
  }, 360_000)
})
