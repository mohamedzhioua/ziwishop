import { randomInt, randomUUID } from 'node:crypto'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { beforeAll, describe, expect, it } from 'vitest'
import { fillIn } from '../src/fill-in.js'
import { Refusal } from '../src/problem-details.js'
import { inEachCurrency, plainProduct, startApp } from './support/app.js'
import { useDatabase } from './support/database.js'
import { withoutHurry } from './support/meeting.js'
import { expectSums, inMinutes, promisesIn } from './support/promises.js'

/** So long they go on, and on a slow computer until each act had an answer: then at most twice as long. */
const LONG = 4_000
/** Beside the one who sends files. All of them together find a free connection for each save: there are ten. */
const PEOPLE = 8

const ACTS = ['open', 'buy', 'leave', 'job', 'received', 'damaged', 'counted', 'look', 'file']
/** Every answer that is right while others change the same pieces. A number in a field is written as #. */
const EXPECTED = [
  ...ACTS.map((act) => `${act} done`),
  ...['open', 'buy'].map((act) => `${act} not-enough`),
  'damaged /lines/#/pieces not-enough',
  ...['changed', 'promised'].map((code) => `counted /lines/#/pieces ${code}`),
  'file /#/pieces changed',
  'file /#/pieces_new promised',
]

/** Numbers that look like chance, and are the same again for the same seed (mulberry32). Each is from 0 to below `end`. */
function chance(seed: number) {
  let state = seed
  return (end: number) => {
    state = (state + 0x6d2b79f5) | 0
    let mixed = Math.imul(state ^ (state >>> 15), state | 1)
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61)
    return Math.floor((((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32) * end)
  }
}

describe('whatever buyers, staff and the job do at once', { tags: ['database'] }, () => {
  const { url, pool } = useDatabase()
  let app: NestFastifyApplication
  let promises: ReturnType<typeof promisesIn>
  let variants: { id: string; code: string }[]
  /** How often each answer came. */
  const answers = new Map<string, number>()

  const say = (answer: string) => answers.set(answer, (answers.get(answer) ?? 0) + 1)
  /** The acts without any answer, yes or no. Which one gets a yes is chance: on a slow computer a file may never. */
  const missing = () => ACTS.filter((act) => ![...answers.keys()].some((answer) => answer.startsWith(`${act} `)))
  /** What the module says to the bag, to the order and to the job. */
  const ask = async (act: string, work: Promise<unknown>) => {
    try {
      await work
      say(`${act} done`)
      return true
    } catch (error) {
      if (error instanceof Refusal) for (const { code } of error.fields) say(`${act} ${code}`)
      else say(`${act} ${String(error)}`)
      return false
    }
  }
  /** What a route says to staff. */
  const send = async (act: string, path: string, type: string, payload: string) => {
    const headers = { 'content-type': type }
    const answer = await app.inject({ method: 'POST', url: `/api/admin/ziwi/${path}`, headers, payload })
    const { fields, seen } = answer.json<{ fields?: { field: string; code: string }[]; seen?: string }>()
    if (answer.statusCode === 200) say(`${act} done`)
    else if (answer.statusCode !== 409 || !fields) say(`${act} ${answer.statusCode}`)
    else for (const { field, code } of fields) say(`${act} ${field.replace(/\d+/, '#')} ${code}`)
    return seen
  }

  /** Some of the four, in any order, with what is there of each just now, and a number for each. */
  async function some(any: (end: number) => number, most: number) {
    const left = [...variants]
    const chosen = Array.from({ length: 1 + any(4) }, () => left.splice(any(left.length), 1)[0]!)
    const now = await promises.stock.linesOf(chosen.map(({ id }) => id))
    return chosen.map(({ id, code }, at) => ({ variantId: id, code, seen: now[at]!.pieces, pieces: 1 + any(most) }))
  }

  /** One who buys and works in the shop at the same time. Nobody else touches this bag and these orders. */
  async function person(any: (end: number) => number, isOver: () => boolean) {
    const bag = randomUUID()
    const orders: string[] = []
    const change = async (reason: string, lines: { variantId: string; pieces: number; seen?: number }[]) =>
      await send(reason, 'stock/changes', 'application/json', JSON.stringify({ reason, lines }))
    const acts = [
      // Every second promise is over at once, so the job always finds some.
      async () => ask('open', promises.open(bag, await some(any, 2), inMinutes(any(2) === 0 ? -1 : 15))),
      async () => {
        const order = randomUUID()
        if (await ask('buy', promises.buy(bag, order, await some(any, 2)))) orders.push(order)
      },
      () => ask('leave', promises.leave(bag)),
      () => ask('leave', promises.leave(orders.splice(any(orders.length), 1)[0] ?? bag)),
      () => ask('job', promises.stock.freeWhatRanOut(new Date())),
      async () => change('received', plain(await some(any, 4))),
      async () => change('damaged', plain(await some(any, 4))),
      async () => change('counted', counted(await some(any, 12))),
    ]
    while (!isOver()) await acts[any(acts.length)]!()
  }
  const plain = (lines: { variantId: string; pieces: number }[]) =>
    lines.map(({ variantId, pieces }) => ({ variantId, pieces }))
  const counted = (lines: { variantId: string; pieces: number; seen: number }[]) =>
    lines.map(({ variantId, pieces, seen }) => ({ variantId, pieces, seen }))

  /** The API reads one file after the other, so one person sends them all. */
  async function sender(any: (end: number) => number, isOver: () => boolean) {
    while (!isOver()) {
      const rows = (await some(any, 12)).map(({ code, seen, pieces }) => `${code},${seen},${pieces}\r\n`)
      const file = `code,pieces,pieces_new\r\n${rows.join('')}`
      const seen = await send('look', 'products/file/look', 'text/csv', file)
      if (seen) await send('file', `products/file?seen=${seen}`, 'text/csv', file)
    }
  }

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: url })
    promises = promisesIn(app)
    const prices = inEachCurrency(5900)
    const sizes = ['S', 'M', 'L', 'XL'].map((size) => ({ size, code: `COAT-${size}`, prices }))
    await fillIn(app, plainProduct('Coat', { colours: [{ texts: { en: { name: 'Navy' } }, variants: sizes }] }), 10)
    variants = (await pool.query<{ id: string; code: string }>('SELECT id, code FROM variant ORDER BY code')).rows
  })

  it('the numbers add up, nobody gets a fault, and no two wait for each other', async () => {
    const seed = randomInt(2 ** 31)
    console.log(`promised pieces at random: seed ${seed}`)
    const from = performance.now()
    const isOver = () => {
      const time = performance.now() - from
      return time > 2 * LONG || (time > LONG && missing().length === 0)
    }
    await withoutHurry(async () => {
      const people = Array.from({ length: PEOPLE }, (_, at) => person(chance(seed + at), isOver))
      await Promise.all([...people, sender(chance(seed + PEOPLE), isOver)])
    })
    // Each connection says what it counted when it ends, or some seconds later.
    await app.close()
    const others = `SELECT pid FROM pg_stat_activity
      WHERE datname = current_database() AND backend_type = 'client backend' AND pid <> pg_backend_pid()`
    await expect.poll(async () => (await pool.query(others)).rowCount, { timeout: 5_000 }).toBe(0)

    // A save that ran into another one is done again, and its answer does not show it. Only this number does.
    const deadlocks = 'SELECT deadlocks::int FROM pg_stat_database WHERE datname = current_database()'
    const wrong = `SELECT variant_id, pieces, promised, sum(change)::int AS history FROM stock
      LEFT JOIN stock_history USING (variant_id, place_id) GROUP BY variant_id, place_id, pieces, promised
      HAVING pieces IS DISTINCT FROM sum(change) OR promised NOT BETWEEN 0 AND pieces`
    const all = [...answers.keys()]
    expect({
      unexpected: all.filter((answer) => !EXPECTED.includes(answer)),
      missing: missing(),
      wrong: (await pool.query<object>(wrong)).rows,
      deadlocks: (await pool.query<object>(deadlocks)).rows,
    }).toEqual({ unexpected: [], missing: [], wrong: [], deadlocks: [{ deadlocks: 0 }] })
    await expectSums(pool)
  })
})
