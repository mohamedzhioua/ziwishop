import { createHash, randomUUID } from 'node:crypto'
import { cp, readdir, readFile, rm } from 'node:fs/promises'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { isDeepStrictEqual } from 'node:util'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import type { OpenAPIObject } from '@nestjs/swagger'
import { afterAll, afterEach, aroundAll, beforeAll, describe, expect, inject, it, vi } from 'vitest'
import { CONFIG, type Config } from '../../src/config.js'
import { Database } from '../../src/database/database.js'
import { createOpenApiDocument } from '../../src/openapi.js'
import openapi from '../../openapi.json' with { type: 'json' }
import { allRows, putBack, valuesIn, type Rows } from '../support/all-rows.js'
import { startApp } from '../support/app.js'
import { useDatabase } from '../support/database.js'
import { fillShop, type Named } from '../support/full-shop.js'
import { withoutHurry } from '../support/meeting.js'
import { plainPicture } from '../support/plain-picture.js'
import { BUYER } from '../support/purchase.js'
import { openShop } from '../support/shops.js'

/** What a request says beside its route and its shop. */
interface Asked {
  path?: Record<string, string>
  query?: Record<string, string>
  body?: unknown
  type?: string
}
interface Route {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE'
  url: string
}

const WAITS_FOR_A_LOCK = `SELECT pid FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`

/** The routes that are about no shop. Each other one has the shop in its address. */
const WITHOUT_SHOP = ['Health_live', 'Health_ready', 'AdminShops_list']

const HERE = { country: 'tn', language: 'en' }
const names = (name: string) => ['ar', 'fr', 'en'].map((language) => ({ language, name }))
const texts = (name: string) => names(name).map((text) => ({ ...text, description: null }))
const money = (amount: number) => ({ currency: 'TND', amount })
const prices = [money(3000), { currency: 'EUR', amount: 100 }, { currency: 'GBP', amount: 90 }]

/** A file that gives the first variant of this product another price. */
const fileOf = ({ product, colour, variants }: Named) =>
  `code,product,colour,price_EUR\r\n${variants[0]!.code},${product},${colour},77.00\r\n`
/** With what a save sends back of what was seen before: of a look at that file, at that note, and the versions. */
type Shop = Named & { lookedAtFile: string; lookedAtNote: string; versions: { product: number; country: number } }

/**
 * How to ask each route for a thing of this shop, so that it is answered with yes. Who adds a route to the API adds it here: each
 * id, code, address, number and text that a request can name comes from `of`. What else it says is the same in every shop.
 */
const ASK: Record<string, (of: Shop) => Asked | Promise<Asked>> = {
  Shop_one: () => ({}),
  ShopBag_one: () => ({ query: HERE }),
  ShopBag_add: ({ variants }) => ({ query: HERE, body: { code: variants[0]!.code, pieces: 1 } }),
  ShopBag_set: ({ variants }) => ({ query: HERE, body: { code: variants[0]!.code, pieces: 2 } }),
  ShopBag_checkout: () => ({ query: HERE }),
  ShopProducts_list: () => ({ query: HERE }),
  ShopProducts_one: ({ productPage }) => ({ path: { address: productPage }, query: HERE }),
  ShopNew_list: () => ({ query: HERE }),
  ShopPictures_file: ({ picture }) => ({ path: { id: picture, width: '400' } }),
  ShopAddresses_list: () => ({}),
  ShopCategories_one: ({ categoryPage }) => ({ path: { address: categoryPage }, query: HERE }),
  ShopCollections_one: ({ collectionPage }) => ({ path: { address: collectionPage }, query: HERE }),
  ShopFrame_one: () => ({ query: HERE }),
  ShopOrders_buy: ({ key, seen, email }) => ({
    query: HERE,
    body: { ...BUYER, key, seen, email, wayToPay: 'cash' },
  }),
  ShopFollowedOrder_one: ({ number, email }) => ({ body: { number, email } }),
  ShopLastOrder_one: () => ({ query: { country: 'tn' } }),

  AdminProducts_list: () => ({}),
  AdminProducts_add: () => ({ body: { texts: texts('new') } }),
  AdminProducts_one: ({ product }) => ({ path: { id: product } }),
  AdminProducts_save: ({ product, colour, variants, picture, category, collection, guide, versions }) => ({
    path: { id: product },
    body: {
      version: versions.product,
      texts: texts('saved'),
      colours: [
        {
          id: colour,
          texts: names('saved'),
          model: { height: 170, sizeId: variants[0]!.sizeId },
          variants: variants.map((variant) => ({ ...variant, prices, forSale: true })),
          pictures: [{ id: picture, texts: ['ar', 'fr', 'en'].map((language) => ({ language, text: null })) }],
        },
      ],
      categories: [category],
      collections: [collection],
      facts: {
        ...{ fit: null, origin: null, fabric: [], lining: [] },
        care: ['ar', 'fr', 'en'].map((language) => ({ language, text: null })),
      },
      sizeGuideId: guide,
    },
  }),
  AdminProducts_show: ({ product, versions }) => ({ path: { id: product }, body: { version: versions.product } }),
  AdminProducts_hide: ({ product }) => ({ path: { id: product } }),
  AdminProductsFile_download: () => ({ query: { language: 'en' } }),
  AdminProductsFile_look: (of) => ({ body: fileOf(of), type: 'text/csv' }),
  AdminProductsFile_save: (of) => ({ query: { seen: of.lookedAtFile }, body: fileOf(of), type: 'text/csv' }),
  AdminSizes_list: () => ({}),
  AdminSizes_save: ({ variants }) => ({
    body: {
      sizes: variants.map(({ sizeId }, at) => ({
        id: sizeId,
        version: 1,
        name: `new ${at}`,
        texts: names(`new ${at}`),
      })),
    },
  }),
  AdminCategories_list: () => ({}),
  AdminCategories_add: ({ parent }) => ({ body: { parentId: parent, texts: names('new') } }),
  AdminCategories_saveOrder: ({ parent, category }) => ({
    body: { categories: [parent, category].map((id) => ({ id, version: 1 })) },
  }),
  AdminCategories_save: ({ category, parent }) => ({
    path: { id: category },
    body: { parentId: parent, texts: names('new'), version: 1 },
  }),
  AdminCollections_list: () => ({}),
  AdminCollections_add: () => ({ body: { texts: names('new') } }),
  AdminCollections_saveOrder: ({ collection }) => ({ body: { collections: [{ id: collection, version: 1 }] } }),
  AdminCollections_save: ({ collection }) => ({ path: { id: collection }, body: { texts: names('new'), version: 1 } }),
  AdminSizeGuides_list: () => ({}),
  AdminSizeGuides_add: ({ variants }) => ({
    body: {
      texts: names('new'),
      measures: [{ texts: names('new'), measurements: variants.map(({ sizeId }) => ({ sizeId, millimetres: 900 })) }],
    },
  }),
  AdminSizeGuides_save: ({ guide, measure, variants }) => ({
    path: { id: guide },
    body: {
      version: 1,
      texts: names('new'),
      measures: [
        {
          id: measure,
          texts: names('new'),
          measurements: variants.map(({ sizeId }) => ({ sizeId, millimetres: 900 })),
        },
      ],
    },
  }),
  AdminPictures_add: async ({ colour }) => ({
    path: { id: colour },
    body: await plainPicture(),
    type: 'image/png',
  }),
  AdminPictures_takeAway: ({ picture }) => ({ path: { id: picture } }),
  AdminPictures_file: ({ picture }) => ({ path: { id: picture, width: '400' } }),
  AdminFacts_list: () => ({}),
  AdminLowStock_list: () => ({}),
  AdminBar_one: () => ({}),
  AdminBar_save: () => ({
    body: {
      version: 2,
      countries: ['tn', 'fr', 'gb'].map((country) => ({
        country,
        texts: ['ar', 'fr', 'en'].map((language) => ({ language, text: 'new' })),
      })),
    },
  }),
  AdminHome_tasks: () => ({}),
  AdminHome_numbers: () => ({ query: { country: 'tn' } }),
  AdminPayments_received: ({ waiting }) => ({ body: { orders: [waiting] } }),
  AdminPayments_takenBack: ({ paid }) => ({ body: { orders: [paid] } }),
  AdminCountries_list: () => ({}),
  AdminCountries_save: ({ versions }) => ({
    path: { country: 'gb' },
    body: {
      ...{ version: versions.country, returnDays: 14, freeFrom: null },
      ...{ delivery: { currency: 'GBP', amount: 500 }, returnFee: { currency: 'GBP', amount: 500 } },
    },
  }),
  AdminStock_change: ({ variants }) => ({
    body: { reason: 'received', lines: variants.map(({ id }) => ({ variantId: id, pieces: 1 })) },
  }),
  AdminStock_setLowLevels: ({ variants }) => ({
    body: { lines: [{ variantId: variants[1]!.id, lowLevel: 5, seen: 30 }] },
  }),
  AdminStock_history: ({ variants }) => ({ path: { variantId: variants[0]!.id } }),
  AdminCustomers_search: ({ email }) => ({ body: { search: email } }),
  AdminCustomers_one: ({ waiting }) => ({ path: { id: waiting } }),
  AdminNotes_all: ({ paid }) => ({ path: { id: paid } }),
  AdminNotes_write: ({ waiting, noteKey }) => ({ path: { id: waiting }, body: { key: noteKey, text: 'new' } }),
  AdminNotes_look: ({ waiting }) => ({ path: { id: waiting }, body: { text: 'new' } }),
  AdminNotes_send: (of) => ({
    path: { id: of.waiting },
    body: { key: of.noteKey, text: 'new', seen: of.lookedAtNote },
  }),
  AdminOrders_list: ({ variants, number }) => ({ query: { variant: variants[0]!.id, number } }),
  AdminOrders_one: ({ waiting }) => ({ path: { id: waiting } }),
  AdminOrders_confirm: ({ waiting }) => ({ body: { orders: [waiting] } }),
  AdminOrders_cancel: ({ waiting }) => ({ body: { orders: [waiting], reason: 'other' } }),
}

/**
 * The routes whose answer has no word, no id and no sum of a shop, and why. That the second shop changes nothing of it in the first
 * one is asked of these too.
 */
const SHOWS_NOTHING: Record<string, string> = {
  ShopPictures_file: 'It is a file. Whose file it is: shops-side-by-side.test.ts.',
  AdminPictures_file: 'It is a file, as above.',
  AdminFacts_list: 'The facts that one can choose from are the same in every shop.',
  AdminProductsFile_look: 'It says how many products would change, and no name of one.',
  AdminHome_tasks: 'It says how many orders and products wait.',
  AdminStock_history: 'It says when, why and how many pieces.',
}

/** An id that a request can hold and that `ASK` leaves out, and why. */
const LEFT_OUT: Record<string, string> = {
  'AdminSizeGuides_add body.measures.*.id':
    'A new guide has no measure yet, so an id there is refused, whoever has it.',
}

/** The same as above with the key of a note that is not there yet. With that of the note itself no second one is written. */
const withNewNote = (of: Shop): Shop => ({ ...of, noteKey: randomUUID() })

/** What belongs to nobody, in the same form: no shop has it. */
const nowhere = (value: string) => {
  if (/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value)) return value.slice(0, 24) + randomUUID().slice(-12)
  // The letters of an address, a code, a number or a mark, from the last to the first. One of its own would be another thing.
  return value.includes('@') ? `no-${value}` : [...value].toReversed().join('')
}
const nowhereIn = (named: Shop): Shop => {
  const known = new Map<string, string>()
  const other = (value: string) => {
    if (!known.has(value)) known.set(value, nowhere(value))
    return known.get(value)!
  }
  const variants = named.variants.map(({ id, sizeId, code }) => ({
    id: other(id),
    sizeId: other(sizeId),
    code: other(code),
  }))
  const texts = Object.entries(named).filter((entry): entry is [string, string] => typeof entry[1] === 'string')
  return { ...named, ...Object.fromEntries(texts.map(([name, value]) => [name, other(value)])), variants }
}

type Place = (string | number)[]
/** Where a request says something else in one shop than in the other: each such place names a thing of the shop. */
function placesOf(one: unknown, other: unknown, at: Place = []): Place[] {
  if (typeof one === 'string') return one === other ? [] : [at]
  if (typeof one !== 'object' || one === null || Buffer.isBuffer(one)) return []
  const of = other as Record<string, unknown>
  return Object.entries(one).flatMap(([key, value]) => placesOf(value, of[key], [...at, key]))
}
const valueAt = (asked: unknown, place: Place) =>
  place.reduce((part, key) => (part as Record<string | number, unknown>)[key], asked) as string
/** The same request with the values of another one at these places. */
function withThose(asked: Asked, other: Asked, places: Place[]): Asked {
  if (Buffer.isBuffer(asked.body)) return { ...asked, path: other.path && places.length > 0 ? other.path : asked.path }
  const mixed = structuredClone(asked)
  for (const place of places) {
    const last = place.at(-1)!
    ;(valueAt(mixed, place.slice(0, -1)) as unknown as Record<string | number, unknown>)[last] = valueAt(other, place)
  }
  return mixed
}

interface Schema {
  $ref?: string
  format?: string
  properties?: Record<string, Schema>
  items?: Schema
  anyOf?: Schema[]
  oneOf?: Schema[]
  allOf?: Schema[]
}
/** Where such a value holds an id: `colours.*.id`. */
function idsIn(schema: Schema, at: string[]): string[] {
  const { schemas } = openapi.components as unknown as { schemas: Record<string, Schema> }
  const {
    format,
    properties = {},
    items,
    anyOf = [],
    oneOf = [],
    allOf = [],
  } = schema.$ref ? schemas[schema.$ref.split('/').at(-1)!]! : schema
  if (format === 'uuid') return [at.join('.')]
  return [
    ...[...anyOf, ...oneOf, ...allOf].flatMap((one) => idsIn(one, at)),
    ...Object.entries(properties).flatMap(([name, one]) => idsIn(one, [...at, name])),
    ...(items ? idsIn(items, [...at, '*']) : []),
  ]
}
/** Every place of a request where an id can stand: in the address, behind its `?`, and in the body. */
function idsOf({ method, url }: Route): string[] {
  const { parameters = [], requestBody } = (openapi as unknown as OpenAPIObject).paths[url]![
    method.toLowerCase() as 'get'
  ]! as {
    parameters?: { in: string; name: string; schema: Schema }[]
    requestBody?: { content: Record<string, { schema: Schema }> }
  }
  const bodies = Object.values(requestBody?.content ?? {}).flatMap(({ schema }) => idsIn(schema, ['body']))
  return [...new Set([...parameters.flatMap((one) => idsIn(one.schema, [one.in, one.name])), ...bodies])]
}

const routes = Object.entries((openapi as unknown as OpenAPIObject).paths).flatMap(([url, methods]) =>
  Object.entries(methods as Record<string, { operationId: string }>).map(([method, { operationId }]) => ({
    name: operationId,
    route: { method: method.toUpperCase(), url } as Route,
  })),
)
const ofShops = routes.filter(({ name }) => !WITHOUT_SHOP.includes(name))

describe('every route of the API (needs R9)', { tags: ['database'], timeout: 120_000 }, () => {
  const { url, pool } = useDatabase({ isInShop: false })
  const A = 'ziwi'
  const B = 'secret-house'
  const MARK = 'zzqx'
  const ids: Record<string, string> = { [A]: inject('ziwi') }
  const shops: Record<string, Shop> = {}
  let app: NestFastifyApplication
  let folder: string
  let was: Rows
  const keptFiles = new Map<string, string[]>()
  /** What each question of the first shop was answered before there was a second one. */
  const alone = new Map<string, string>()
  /** Every value that only the second shop has. */
  const secrets = { texts: [] as string[], numbers: new Set<number>() }

  // What a save may take is another test. Here a busy computer changes no answer.
  aroundAll((run) => withoutHurry(run))

  const send = ({ method, url }: Route, shop: string, asked: Asked, cookie = '') => {
    const filled = url.replaceAll(/\{(\w+)\}/g, (_, name: string) => {
      const value = name === 'shop' ? shop : asked.path?.[name]
      if (value === undefined) throw new Error(`The test does not say what {${name}} is in ${method} ${url}.`)
      return encodeURIComponent(value)
    })
    return app.inject({
      method,
      url: `${filled}?${new URLSearchParams(asked.query).toString()}`,
      headers: { ...(cookie && { cookie }), ...(asked.type && { 'content-type': asked.type }) },
      payload: asked.body as object | undefined,
    })
  }
  const asked = (name: string, shop: Shop) => {
    const ask = ASK[name]
    if (!ask) throw new Error(`No test knows how to ask ${name}: say it in ASK, so that it is asked for two shops.`)
    return ask(shop)
  }
  const cookieOf = (shop: string, of = shops[shop]!) => `bag-${shop}=${of.cookie}`
  /** All of an answer but what the clock changes: the moment when it came, and for how long an order waits. */
  const shown = ({ headers, rawPayload }: { headers: object; rawPayload: Buffer }) =>
    `${JSON.stringify({ ...headers, date: undefined })}\n${rawPayload.toString('utf8').replaceAll(/"waits":\d+/g, '')}`

  /** Each thing of the second shop that an answer holds. What the request itself said does not count. */
  function told(answer: Awaited<ReturnType<typeof send>>, said = ''): string[] {
    const all = shown(answer)
    const texts = secrets.texts.filter((text) => all.includes(text) && !said.includes(text))
    const isJson = String(answer.headers['content-type']).includes('json')
    const numbers = isJson ? valuesIn(answer.json()).filter((value) => secrets.numbers.has(value as number)) : []
    return [...texts, ...numbers.map(String)]
  }

  const files = async (from: string, to: string) => {
    await rm(to, { recursive: true, force: true })
    await cp(from, to, { recursive: true })
  }
  /** Each file of a shop, with a fingerprint of what stands in it. */
  async function filesOf(shop: string, root = folder): Promise<string[]> {
    const found = await readdir(path.join(root, shop), { recursive: true, withFileTypes: true })
    const each = found.filter((one) => one.isFile()).map((one) => path.join(one.parentPath, one.name))
    const marks = each.map(async (file) => {
      const mark = createHash('sha256').update(await readFile(file))
      return `${path.relative(root, file)} ${mark.digest('hex')}`
    })
    return (await Promise.all(marks)).toSorted()
  }
  /** Nothing of this shop has changed: no row, and no file. */
  async function expectUntouched(shop: string, now: Rows, what: string) {
    expect(now.get(ids[shop]!), `${what}: a row of the other shop changed`).toEqual(was.get(ids[shop]!))
    expect(await filesOf(shop), `${what}: a file of the other shop changed`).toEqual(keptFiles.get(shop))
  }
  async function asBefore() {
    await putBack(pool, was)
    for (const [shop, kept] of keptFiles) {
      if (!isDeepStrictEqual(await filesOf(shop), kept)) return await files(`${folder}-kept`, folder)
    }
  }

  /** Two full shops. Afterwards each test finds them as they are now. */
  async function fill(address: string, word: string, coins: number) {
    const named = await fillShop(app, pool, { address, word, coins })
    const versionOf = async (row: string, ...values: string[]) =>
      (await pool.query<{ version: number }>(`SELECT version FROM ${row}`, values)).rows[0]!.version
    const file: Shop = {
      ...{ ...named, lookedAtFile: '', lookedAtNote: '' },
      versions: {
        product: await versionOf('product WHERE id = $1', named.product),
        country: await versionOf("country_rule WHERE country = 'gb' AND shop_id = $1", ids[address]!),
      },
    }
    const look = async (name: string, asked: Asked) => {
      const { route } = routes.find((one) => one.name === name)!
      return (await send(route, address, asked)).json<{ seen: string }>().seen
    }
    file.lookedAtFile = await look('AdminProductsFile_look', { body: fileOf(file), type: 'text/csv' })
    file.lookedAtNote = await look('AdminNotes_look', { path: { id: file.waiting }, body: { text: 'new' } })
    shops[address] = file
    // The checkouts stay open for as long as these tests take.
    await pool.query("UPDATE bag SET checkout_ends = checkout_ends + interval '1 day' WHERE checkout_ends IS NOT NULL")
    await pool.query("UPDATE promised_pieces SET until = until + interval '1 day' WHERE until IS NOT NULL")
  }

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: url })
    folder = app.get<Config>(CONFIG).PICTURES_DIR
    await fill(A, 'ownword', 310_100)
    for (const { name, route } of ofShops.filter(({ route }) => route.method === 'GET')) {
      alone.set(name, shown(await send(route, A, await asked(name, shops[A]!), cookieOf(A))))
    }
    ids[B] = (await openShop(pool, B)).id
    await fill(B, MARK, 770_700)
    was = await allRows(pool)
    await files(folder, `${folder}-kept`)
    for (const shop of [A, B]) keptFiles.set(shop, await filesOf(shop))
    expect(keptFiles.get(B)).toHaveLength(5)

    const valuesOf = (shop: string) => valuesIn(was.get(ids[shop]!)!.map(({ row }) => row))
    const common = new Set(valuesOf(A))
    const only = valuesOf(B).filter((value) => !common.has(value))
    const isMoment = (text: string) => /^\d{4}-\d\d-\d\dT/.test(text)
    const texts = only.filter((value) => typeof value === 'string').filter((text) => !isMoment(text))
    secrets.texts = [...new Set([B, ...texts])]
    secrets.numbers = new Set(only.filter((value) => typeof value === 'number' && value >= 1_000) as number[])
  }, 180_000)
  afterAll(async () => {
    await app.close()
    await rm(`${folder}-kept`, { recursive: true, force: true })
  })

  // Also after a test that failed: the next one is about another route.
  afterEach(asBefore)

  it('has the shop in its address, and this test knows how to ask it', () => {
    // The file is read before the API runs. A route that is not in it would be asked nothing here.
    expect(Object.keys(openapi.paths)).toEqual(Object.keys(createOpenApiDocument(app).paths))
    const wrong = routes.filter(({ route }) => !/^\/api\/(shop|admin)\/\{shop\}(\/|$)/.test(route.url))
    expect(wrong.map(({ name }) => name).toSorted()).toEqual(WITHOUT_SHOP.toSorted())
    const unknown = ofShops.filter(({ name }) => !ASK[name]).map(({ name }) => `${name} is not in ASK of this test`)
    expect(unknown).toEqual([])
    const gone = Object.keys(ASK).filter((name) => !ofShops.some((one) => one.name === name))
    expect(gone.map((name) => `${name} is in ASK, and no route of the API`)).toEqual([])
  })

  it('says in each place of a request that can hold an id one that the shop has', async () => {
    const missing: string[] = []
    // One that somebody made up would differ in both shops too, and nobody would find it.
    const ofB = new Set(valuesIn(was.get(ids[B]!)!.map(({ row }) => row)))
    for (const { name, route } of ofShops) {
      const theirs = await asked(name, shops[B]!)
      const places = placesOf(await asked(name, shops[A]!), theirs).filter((place) => ofB.has(valueAt(theirs, place)))
      // A number in such a place says which one of a list it is.
      const filled = places.map((place) => `${name} ${place.join('.').replaceAll(/\.\d+(?=\.|$)/g, '.*')}`)
      const can = idsOf(route).map((id) => `${name} ${id}`)
      missing.push(...can.filter((id) => !filled.includes(id)))
    }
    expect(missing).toEqual(Object.keys(LEFT_OUT))
  })

  it('each table has a row of both shops, and each text of the second one is its own', () => {
    const tablesOf = (shop: string) => new Set(was.get(ids[shop]!)!.map(({ table }) => table))
    expect(tablesOf(A)).toEqual(tablesOf(B))
    const known = secrets.texts.filter((text) => !text.toLowerCase().includes(MARK))
    // Ids, fingerprints, marks, numbers of orders, the subject of a note, and the shop.
    expect(
      known.filter(
        (text) => !/^([0-9a-f-]{36}|[0-9a-f]{64}|(About your order )?[2-9A-Z]{4}-[2-9A-Z]{4}|secret-house)$/.test(text),
      ),
    ).toEqual([])
  })

  describe.each(ofShops)('$name', ({ name, route }) => {
    it('is answered with 404 without a shop and for one that is not there, and nothing is written', async () => {
      const of = await asked(name, shops[A]!)
      const noShop = { type: '/problems/no-shop', title: 'Not Found', status: 404 }
      for (const shop of ['nowhere', 'ZIWI', 'zi.wi', 'z'.repeat(31)]) {
        const answer = await send(route, shop, of, `bag-${shop}=${shops[A]!.cookie}`)
        expect(answer.json(), shop).toEqual({ ...noShop, detail: 'There is no shop at this address.' })
      }
      const without = await send({ ...route, url: route.url.replace('/{shop}', '') }, '', of)
      expect(without.statusCode).toBe(404)
      expect(told(without, JSON.stringify(of))).toEqual([])
      expect(await allRows(pool)).toEqual(was)
    })

    it('says yes in both shops, and only the second one shows what is its own', async () => {
      const own = await send(route, A, await asked(name, withNewNote(shops[A]!)), cookieOf(A))
      expect(own.statusCode, own.payload).toBeLessThan(300)
      if (alone.has(name)) expect(shown(own)).toBe(alone.get(name))
      expect(told(own)).toEqual([])
      await expectUntouched(B, await allRows(pool), name)
      await asBefore()

      const theirs = await send(route, B, await asked(name, withNewNote(shops[B]!)), cookieOf(B))
      expect(theirs.statusCode, theirs.payload).toBeLessThan(300)
      const now = await allRows(pool)
      await expectUntouched(A, now, name)
      // A save often says only that it is done. Then what it wrote must be there.
      const didNothing = told(theirs).length === 0 && isDeepStrictEqual(now.get(ids[B]!), was.get(ids[B]!))
      expect(didNothing, `${name}: no answer and no row is of its shop. Does this test ask for too little?`).toBe(
        name in SHOWS_NOTHING,
      )
    })

    it('finds nothing of the second shop, and says the same as of a thing that no shop has', async () => {
      const [own, theirs, nobodys] = [withNewNote(shops[A]!), shops[B]!, nowhereIn(shops[B]!)]
      const [plain, other, none] = [await asked(name, own), await asked(name, theirs), await asked(name, nobodys)]
      const places = placesOf(plain, other)
      const sets = [[], ...places.map((place) => [place]), ...(places.length > 1 ? [places] : [])]
      const before = was.get(ids[B]!)
      const idsOfB = new Set(before!.map(({ row }) => row.id).filter(Boolean))

      for (const set of sets) {
        // No route of staff reads the cookie of a bag, so for those once is enough.
        const cookies = name.startsWith('Shop') || set === sets.at(-1) ? [false, true] : [false]
        for (const withCookie of cookies) {
          const what = `${JSON.stringify(set)}${withCookie ? ' with the cookie of the other shop' : ''}`
          /** The answer without what cannot be the same twice: what was said, its mark, a new id, a new number, and a moment. */
          const askedFor = async (from: Asked, named: Shop) => {
            const mixed = withThose(plain, from, set)
            const cookie = withCookie ? `${cookieOf(A, named)}; ${cookieOf(B, named)}` : cookieOf(A)
            const answer = await send(route, A, mixed, cookie)
            const said = JSON.stringify(mixed)
            const now = await allRows(pool)
            await expectUntouched(B, now, what)
            expect(told(answer, said), `${what}: it tells what is not of its shop`).toEqual([])
            const pointsTo = valuesIn(now.get(ids[A]!)!.map(({ row }) => row)).filter((value) => idsOfB.has(value))
            expect(pointsTo, `${what}: a row points to the other shop`).toEqual([])
            await asBefore()
            const text = set.reduce((text, place) => text.replaceAll(valueAt(from, place), '<said>'), answer.payload)
            return [
              answer.statusCode,
              text
                .replaceAll(/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/g, '<id>')
                .replaceAll(/[0-9a-f]{64}/g, '<mark>')
                .replaceAll(/\d{4}-\d\d-\d\dT[\d:.]+Z/g, '<moment>')
                .replaceAll(/[2-9A-Z]{4}-[2-9A-Z]{4}/g, '<number>'),
            ]
          }
          expect(await askedFor(other, theirs), what).toEqual(await askedFor(none, nobodys))
        }
      }
    })
  })

  // One file with products at a time, for all shops together: two of the biggest at once take as long as the admin waits. So
  // the other shop is told to come again, and that at once (`docs/reference/products-file.md`).
  const ONE_AT_A_TIME = ['AdminProductsFile_save']
  const writing = ofShops.filter(({ route }) => route.method !== 'GET')
  it.each(writing)(
    '$name keeps nobody waiting: while it is saved in one shop, the other saves at once',
    async ({ name, route }) => {
      const database = app.get(Database)
      const save = database.save.bind(database)
      let goOn = () => undefined as void
      const mayEnd = new Promise<void>((resolve) => (goOn = resolve))
      let open = () => undefined as void
      const isOpen = new Promise<void>((resolve) => (open = resolve))
      // All is written and nothing is kept yet: whoever needs the same rows or the same lock has to wait now.
      const held = vi.spyOn(database, 'save').mockImplementationOnce((field, work, level, limits) => {
        const waits = async (tx: Parameters<typeof work>[0]) => {
          const result = await work(tx)
          open()
          await mayEnd
          return result
        }
        return save(field, waits, level, limits)
      })
      const begun: Promise<unknown>[] = []
      try {
        const theirs = send(route, B, await asked(name, withNewNote(shops[B]!)), cookieOf(B)).then((answer) => answer)
        begun.push(theirs)
        // Some of these routes only look, or only make files. Then there is nothing to wait for.
        await Promise.race([isOpen, theirs])
        // Not by the time that it takes, but by PostgreSQL: does anybody wait for a lock?
        let isAnswered = false
        const own = send(route, A, await asked(name, withNewNote(shops[A]!)), cookieOf(A)).then((answer) => {
          isAnswered = true
          return answer
        })
        begun.push(own)
        while (!isAnswered) {
          const { rowCount } = await pool.query(WAITS_FOR_A_LOCK)
          if (rowCount !== 0 && !isAnswered) throw new Error(`${name} waits for the other shop`)
          await sleep(20)
        }
        const answer = await own
        if (ONE_AT_A_TIME.includes(name)) expect(answer.statusCode, answer.payload).toBe(503)
        else expect(answer.statusCode, answer.payload).toBeLessThan(300)
        goOn()
        const late = await theirs
        expect(late.statusCode, late.payload).toBeLessThan(300)
        if (!ONE_AT_A_TIME.includes(name)) return
        const again = await send(route, A, await asked(name, withNewNote(shops[A]!)), cookieOf(A))
        expect(again.statusCode, again.payload).toBeLessThan(300)
      } finally {
        goOn()
        // What is still being saved would be written into the next test.
        await Promise.allSettled(begun)
        held.mockRestore()
      }
    },
  )

  // No question of ours names the shop: PostgreSQL alone keeps the rows apart. So all above is a test of its rule, with nothing
  // before it. This one takes the rule away as well, and shows that the questions above do find what they look for.
  it('without the rule of PostgreSQL the same questions do tell of the second shop', async () => {
    const tables = [...new Set([...was.values()].flat().map(({ table }) => table))].filter((table) => table !== 'job')
    const turn = async (way: 'DISABLE' | 'ENABLE') => {
      for (const table of tables) await pool.query(`ALTER TABLE "${table}" ${way} ROW LEVEL SECURITY`)
    }
    const answers = async () => {
      const each = new Map<string, string>()
      for (const { name, route } of ofShops.filter(({ route }) => route.method === 'GET')) {
        const [plain, other] = [await asked(name, shops[A]!), await asked(name, shops[B]!)]
        const mixed = withThose(plain, other, placesOf(plain, other))
        each.set(name, shown(await send(route, A, mixed, cookieOf(A, shops[B]))))
      }
      return each
    }
    const kept = await answers()
    await turn('DISABLE')
    const open = await answers().finally(() => turn('ENABLE'))
    const silent = [...open].filter(([name, answer]) => answer === kept.get(name)).map(([name]) => name)
    // Not these: two say the same in every shop, a picture is also looked for in the folder of its shop, and the bar is the first row.
    expect(silent.toSorted()).toEqual(
      ['Shop_one', 'AdminFacts_list', 'ShopPictures_file', 'AdminPictures_file', 'AdminBar_one'].toSorted(),
    )
  })
})
