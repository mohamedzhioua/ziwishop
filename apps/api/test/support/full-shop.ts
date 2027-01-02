import { randomUUID } from 'node:crypto'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import type { Pool } from 'pg'
import { COUNTRIES, type Country } from '../../src/countries.js'
import { LANGUAGES } from '../../src/languages.js'
import { inEachCurrency, priceList } from './app.js'
import { browser } from './browser.js'
import { plainPicture } from './plain-picture.js'
import { BUYER, HERE, press, purchaseOf } from './purchase.js'

const countries = Object.keys(COUNTRIES) as Country[]

/** What a shop of a test is made of. `word` is letters only: it stands in each text, code and e-mail address of the shop. */
export interface Made {
  address: string
  word: string
  /** A price in euros, in cents. Every sum of the shop is made of it, so a sum tells whose it is. */
  coins: number
}

/** What one can name of such a shop from outside. Each text is one that no other shop has. */
export interface Named {
  product: string
  /** In the admin, not shown. */
  hidden: string
  colour: string
  /** The part of its address behind the shop: of a colour, a category and a collection. */
  productPage: string
  categoryPage: string
  collectionPage: string
  variants: { id: string; sizeId: string; code: string }[]
  picture: string
  category: string
  parent: string
  collection: string
  guide: string
  measure: string
  /** Three orders: one is waiting, one is paid and has a note, one is cancelled. */
  waiting: string
  paid: string
  cancelled: string
  number: string
  email: string
  note: string
  /** What the browser of staff gave that note, so that it is kept once. */
  noteKey: string
  /** The value of the cookie of a buyer, whose checkout is open, and who has ordered before. */
  cookie: string
  /** What that checkout said. */
  key: string
  seen: string
}

const inEachLanguage = <Text extends object>(text: (language: string) => Text) =>
  LANGUAGES.map((language) => ({ language, ...text(language) }))

/**
 * Fills a shop that is there with one of everything, as staff and buyers do it: through the API, in its own addresses. So each of
 * its tables has a row.
 */
export async function fillShop(
  app: NestFastifyApplication,
  pool: Pool,
  { address, word, coins }: Made,
): Promise<Named> {
  const ask = async <Answer>(method: 'GET' | 'POST' | 'PUT', path: string, payload?: object, type?: string) => {
    const headers = type ? { 'content-type': type } : {}
    const answer = await app.inject({ method, url: `/api/admin/${address}${path}`, payload, headers })
    if (answer.statusCode >= 300) throw new Error(`${method} ${path} of ${address}: ${answer.body}`)
    return (answer.body === '' ? undefined : answer.json()) as Answer
  }
  interface Kept {
    id: string
    version: number
  }
  const names = (what: string) => inEachLanguage((language) => ({ name: `${word} ${what} ${language}` }))

  const { countries: rules } = await ask<{ countries: { country: Country; version: number }[] }>('GET', '/countries')
  for (const { country, version } of rules) {
    const { currency } = COUNTRIES[country]
    const rule = { version, delivery: { currency, amount: coins + 7 }, freeFrom: null, returnDays: 30 }
    await ask('PUT', `/countries/${country}`, { ...rule, returnFee: { currency, amount: coins + 8 } })
  }
  const bar = await ask<Kept>('GET', '/bar')
  const texts = inEachLanguage((language) => ({ text: `${word} bar ${language}` }))
  await ask('PUT', '/bar', { version: bar.version, countries: countries.map((country) => ({ country, texts })) })

  const sizesSent = ['S', 'M'].map((name) => ({ name: `${word}${name}`, texts: names(`size ${name}`) }))
  const { sizes } = await ask<{ sizes: Kept[] }>('PUT', '/sizes', { sizes: sizesSent })
  const sizeIds = sizes.map(({ id }) => id)
  const named = (path: string, more: object) => ask('POST', path, { texts: names(path.slice(1)), ...more })
  await named('/categories', { parentId: null })
  const [parent] = (
    await pool.query<{ id: string }>(
      'SELECT id FROM category WHERE shop_id = (SELECT id FROM shop WHERE address = $1)',
      [address],
    )
  ).rows
  await ask('POST', '/categories', { parentId: parent!.id, texts: names('dresses') })
  await named('/collections', {})
  const measurements = sizeIds.map((sizeId, at) => ({ sizeId, millimetres: 1000 + (coins % 1000) + at }))
  await named('/size-guides', { measures: [{ texts: names('chest'), measurements }] })

  const one = async (what: string) =>
    (
      await pool.query<{ id: string }>(
        `SELECT id FROM ${what} AND shop_id = (SELECT id FROM shop WHERE address = $1) ORDER BY id DESC LIMIT 1`,
        [address],
      )
    ).rows[0]!.id
  const category = await one('category WHERE parent_id IS NOT NULL')
  const collection = await one('collection WHERE true')
  const guide = await one('size_guide WHERE true')

  const describedAs = (what: string) =>
    inEachLanguage((language) => ({ name: `${word} ${what} ${language}`, description: `${word} says ${language}` }))
  const hidden = await ask<Kept>('POST', '/products', { texts: describedAs('unseen') })
  const product = await ask<Kept>('POST', '/products', { texts: describedAs('coat') })
  const variants = sizeIds.map((sizeId, at) => ({
    sizeId,
    code: `${word}-${at}`.toUpperCase(),
    prices: priceList(coins + at * 10),
    forSale: true,
  }))
  const shares = [
    { fibre: 'wool', percent: 80 },
    { fibre: 'silk', percent: 20 },
  ]
  await ask('PUT', `/products/${product.id}`, {
    version: product.version,
    texts: describedAs('coat'),
    colours: [{ texts: names('navy'), model: { height: 178, sizeId: sizeIds[0] }, variants }],
    categories: [category],
    collections: [collection],
    facts: {
      ...{ fit: 'slim', origin: 'TN', fabric: shares, lining: shares },
      care: inEachLanguage((language) => ({ text: `${word} care ${language}` })),
    },
    sizeGuideId: guide,
  })
  const colour = await one('colour WHERE true')
  const variantIds = (
    await pool.query<{ id: string; sizeId: string; code: string }>(
      'SELECT id, size_id AS "sizeId", code FROM variant WHERE colour_id = $1 ORDER BY id',
      [colour],
    )
  ).rows
  await ask('POST', `/colours/${colour}/pictures`, await plainPicture(800 + (coins % 100)), 'image/png')
  const picture = await one('picture WHERE true')
  await pool.query(
    `INSERT INTO picture_text (shop_id, picture_id, language, text)
     SELECT shop_id, id, language, $2 || language FROM picture, unnest($3::text[]) AS language WHERE id = $1`,
    [picture, `${word} seen from `, [...LANGUAGES]],
  )
  const { version } = await ask<Kept>('GET', `/products/${product.id}`)
  await ask('PUT', `/products/${product.id}/show`, { version })

  const [first, second] = variantIds.map(({ id }) => id)
  const received = [
    { variantId: first, pieces: 20 },
    { variantId: second, pieces: 20 },
  ]
  await ask('POST', '/stock/changes', { reason: 'received', lines: received })
  await ask('POST', '/stock/changes', { reason: 'damaged', lines: [{ variantId: second, pieces: 1 }] })
  await ask('PUT', '/stock/low-levels', { lines: [{ variantId: second, lowLevel: 30, seen: 2 }] })

  const email = `${word}@example.com`
  const typed = { ...BUYER, email, name: `${word} buyer`, addressLine1: `${word} street`, town: `${word} town` }
  const codes = variantIds.map(({ code }) => code)
  const here = { ...HERE, shop: address }
  const bought = async (buyer = browser(app)) => {
    for (const code of codes) await buyer.add(code, 1, here)
    const answer = await press(app, buyer, { ...purchaseOf(await buyer.opened(here)), ...typed }, here)
    if (answer.statusCode !== 200) throw new Error(`nothing was bought in ${address}: ${answer.body}`)
    const { number } = answer.json<{ number: string }>()
    return { buyer, number, id: await one(`"order" WHERE number = '${number}'`) }
  }
  const paid = await bought()
  await ask('POST', '/orders/confirm', { orders: [paid.id] })
  await ask('POST', '/orders/money-received', { orders: [paid.id] })
  const text = `${word} says hello`
  const { seen: looked } = await ask<{ seen: string }>('POST', `/orders/${paid.id}/notes/look`, { text })
  const noteKey = randomUUID()
  await ask('POST', `/orders/${paid.id}/notes/send`, { key: noteKey, text, seen: looked })
  const cancelled = await bought()
  await ask('POST', '/orders/cancel', { orders: [cancelled.id], reason: 'other' })
  const waiting = await bought(browser(app))
  for (const code of codes) await waiting.buyer.add(code, 1, here)
  const { key, seen } = await waiting.buyer.opened(here)

  const pageOf = async (table: string, id: string) =>
    (await pool.query<{ address: string }>(`SELECT address FROM ${table} WHERE id = $1`, [id])).rows[0]!.address
  return {
    ...{ product: product.id, hidden: hidden.id, colour, variants: variantIds, picture },
    ...{ category, parent: parent!.id, collection, guide, measure: await one('measure WHERE true') },
    productPage: await pageOf('colour', colour),
    categoryPage: await pageOf('category', category),
    collectionPage: await pageOf('collection', collection),
    ...{ waiting: waiting.id, paid: paid.id, cancelled: cancelled.id, number: waiting.number, email },
    ...{ note: await one('order_note WHERE true'), noteKey },
    cookie: waiting.buyer.cookie.split('=')[1]!,
    ...{ key, seen },
  }
}

/** The price in each currency that this variant of such a shop has, from the first one on. */
export const pricesOf = ({ coins }: Pick<Made, 'coins'>, at = 0) => inEachCurrency(coins + at * 10)
