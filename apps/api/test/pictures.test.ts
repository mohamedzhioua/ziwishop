import { existsSync } from 'node:fs'
import { open, readdir, readFile } from 'node:fs/promises'
import { request, type IncomingMessage } from 'node:http'
import type { AddressInfo } from 'node:net'
import path from 'node:path'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import sharp from 'sharp'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { CONFIG, type Config } from '../src/config.js'
import { Database } from '../src/database/database.js'
import { PictureStore } from '../src/modules/catalogue/picture-store.js'
import { startApp } from './support/app.js'
import { useDatabase } from './support/database.js'
import { savesDuring } from './support/meeting.js'

const MB = 1024 * 1024
const WIDTHS = [400, 800, 1200, 1600]
const PLACES = ['shop', 'admin']
const KEPT_BY = { shop: 'public', admin: 'private' } as Record<string, string>
const nobody = '01900000-0000-7000-8000-000000000000'

interface Picture {
  id: string
  width: number
  height: number
}

// Every file is made here, so no photograph of a stranger lies in the repository.
const plain = (width: number, height: number, background = '#c03030') =>
  sharp({ create: { width, height, channels: 3, background } })
const jpeg = await plain(900, 600).jpeg().toBuffer()
const small = await plain(799, 600).jpeg().toBuffer()
const tall = await plain(800, 16_384).png().toBuffer()
/** It takes a second or more, so that others have to wait. */
const slow = await plain(7000, 7000).png().toBuffer()
const huge = await plain(7500, 8000).png().toBuffer()
const svg = Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="600"><rect width="9" height="9"/></svg>',
)
const twoFrames = await Promise.all(['#c03030', '#3030c0'].map((colour) => plain(900, 600, colour).png().toBuffer()))
const animated = await sharp(twoFrames, { join: { animated: true } })
  .webp()
  .toBuffer()

describe('a picture of a colour', { tags: ['database'] }, () => {
  const { url, pool } = useDatabase()
  let app: NestFastifyApplication
  let folder: string
  let colour: { id: string; product_id: string }

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: url })
    // For the two tests that need a real connection. All others ask with `inject`.
    await app.listen(0, '127.0.0.1')
    folder = path.join(app.get<Config>(CONFIG).PICTURES_DIR, 'ziwi')
  })
  beforeEach(async () => {
    const added = `WITH added AS (INSERT INTO product DEFAULT VALUES RETURNING id)
      INSERT INTO colour (product_id) SELECT id FROM added RETURNING id, product_id`
    colour = (await pool.query<typeof colour>(added)).rows[0]!
  })
  afterAll(() => app.close())

  const send = (bytes: Buffer | string, type?: string, to = colour.id) =>
    app.inject({
      method: 'POST',
      url: `/api/admin/ziwi/colours/${to}/pictures`,
      headers: type ? { 'content-type': type } : {},
      payload: bytes,
    })
  const sent = async (bytes: Buffer = jpeg) => {
    const answer = await send(bytes, 'image/jpeg')
    expect(answer.statusCode).toBe(201)
    return answer.json<Picture>()
  }
  const takeAway = (id: string) => app.inject({ method: 'DELETE', url: `/api/admin/ziwi/pictures/${id}` })
  const fileOf = (id: string, name: string | number) => path.join(folder, id, `${name}`)
  const pictures = async () => (existsSync(folder) ? await readdir(folder) : [])
  const rows = async () => {
    const question = 'SELECT id, place, width, height FROM picture WHERE colour_id = $1 ORDER BY place'
    return (await pool.query<Picture & { place: number }>(question, [colour.id])).rows
  }

  /** Each of the four files as the shop gets it. */
  const inTheShop = (id: string) =>
    Promise.all(
      WIDTHS.map(async (width) => (await app.inject(`/api/shop/ziwi/pictures/${id}/${width}.webp`)).rawPayload),
    )

  it('becomes four files, and the shop and the admin get each of them, to keep for a year', async () => {
    const answer = await send(jpeg, 'image/jpeg')

    expect(answer.statusCode).toBe(201)
    const { id } = answer.json<Picture>()
    expect(answer.json()).toEqual({ id, width: 900, height: 600 })
    expect((await readdir(path.join(folder, id))).sort()).toEqual([
      '1200.webp',
      '1600.webp',
      '400.webp',
      '800.webp',
      'sent',
    ])
    expect(await readFile(fileOf(id, 'sent'))).toEqual(jpeg)
    for (const place of PLACES) {
      for (const width of WIDTHS) {
        const file = await app.inject(`/api/${place}/ziwi/pictures/${id}/${width}.webp`)

        expect(file.statusCode).toBe(200)
        expect(file.headers).toMatchObject({
          'content-type': 'image/webp',
          'content-length': `${file.rawPayload.length}`,
          'cache-control': `${KEPT_BY[place]}, max-age=31536000, immutable`,
          'x-content-type-options': 'nosniff',
        })
        // Never made larger: a photograph of 900 pixels is 900 wide in the two big ones.
        const made = Math.min(width, 900)
        expect(await sharp(file.rawPayload).metadata()).toMatchObject({
          format: 'webp',
          width: made,
          height: Math.round((made * 600) / 900),
        })
      }
    }
  })

  it.each([
    ['an SVG that calls itself a PNG', svg, 'image/png', 400, 'not-a-picture'],
    ['half a JPEG', jpeg.subarray(0, jpeg.length / 2), 'image/jpeg', 400, 'not-a-picture'],
    ['a JPEG whose end is cut off', jpeg.subarray(0, -20), 'image/jpeg', 400, 'not-a-picture'],
    ['an empty body', Buffer.alloc(0), 'image/jpeg', 400, 'not-a-picture'],
    ['a text', Buffer.from('This is no picture.'), 'image/webp', 400, 'not-a-picture'],
    ['3 MB of nothing', Buffer.alloc(3 * MB), 'image/jpeg', 400, 'not-a-picture'],
    ['one that moves', animated, 'image/webp', 400, 'not-a-picture'],
    ['one of 60 million pixels', huge, 'image/png', 400, 'too-large'],
    ['one that is 799 pixels wide', small, 'image/jpeg', 400, 'too-small'],
    ['one that is taller than a WebP can be', tall, 'image/png', 400, 'not-a-picture'],
    ['one over 20 MB', Buffer.alloc(20 * MB + 1), 'image/jpeg', 413, null],
    ['an SVG', svg, 'image/svg+xml', 415, null],
    ['a JSON', '{}', 'application/json', 415, null],
    ['a JSON over 1 MB', JSON.stringify('x'.repeat(MB)), 'application/json', 413, null],
    ['nothing at all', '', undefined, 415, null],
  ])('refuses %s, and leaves no file and no row', async (_, bytes, type, status, code) => {
    const before = await pictures()
    const answer = await send(bytes, type)

    expect(answer.statusCode).toBe(status)
    expect(answer.headers['content-type']).toMatch(/^application\/problem\+json/)
    expect(answer.json()).toMatchObject(
      code ? { type: '/problems/wrong-value', fields: [{ field: '', code }] } : { type: 'about:blank', status },
    )
    expect(await pictures()).toEqual(before)
    expect(await rows()).toEqual([])
  })

  it('is what its bytes say, whatever type the request names', async () => {
    const png = await plain(900, 600).png().toBuffer()

    expect((await send(png, 'image/webp')).statusCode).toBe(201)
  })

  it('is taken with the small fault that some phones write, because every program opens such a photograph', async () => {
    // The head of the pixels says where they end: 63 in the standard, 0 in the files of these phones.
    const photograph = Buffer.from(jpeg)
    const head = photograph.indexOf(Buffer.from([0xff, 0xda])) + 2
    photograph[head + photograph.readUInt16BE(head) - 2] = 0
    await expect(sharp(photograph, { failOn: 'warning' }).toBuffer()).rejects.toThrow('Invalid SOS parameters')

    await sent(photograph)
  })

  it('refuses a colour that nobody has, and leaves no file', async () => {
    const before = await pictures()
    const answer = await send(jpeg, 'image/jpeg', nobody)

    expect(answer.statusCode).toBe(404)
    expect(await pictures()).toEqual(before)
  })

  it('leaves no file when its row is not kept', async () => {
    const before = await pictures()
    await pool.query('ALTER TABLE picture ADD CONSTRAINT none_today CHECK (false) NOT VALID')
    try {
      expect((await send(jpeg, 'image/jpeg')).statusCode).toBe(500)
    } finally {
      await pool.query('ALTER TABLE picture DROP CONSTRAINT none_today')
    }

    expect(await pictures()).toEqual(before)
  })

  it('stands the right way up, and only then is it wide enough or not', async () => {
    // A camera that lay on its side writes the picture as it is and notes: turn it by a quarter.
    const lying = (width: number, height: number) =>
      plain(width, height).withMetadata({ orientation: 6 }).jpeg().toBuffer()

    const picture = await sent(await lying(700, 1200))
    expect(picture).toMatchObject({ width: 1200, height: 700 })
    const [smallest] = await inTheShop(picture.id)
    expect(await sharp(smallest).metadata()).toMatchObject({ width: 400, height: 233 })
    const answer = await send(await lying(1200, 700), 'image/jpeg')
    expect(answer.json()).toMatchObject({ fields: [{ field: '', code: 'too-small' }] })
  })

  it('loses the notes of the camera', async () => {
    const photograph = await plain(900, 600)
      .withExif({
        IFD0: { Model: 'Camera of a test', DateTime: '2026:12:27 10:00:00' },
        IFD2: { BodySerialNumber: 'SN-12345' },
        IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '36/1 48/1 0/1' },
      })
      .withXmp('<x:xmpmeta xmlns:x="adobe:ns:meta/"><note>in the garden</note></x:xmpmeta>')
      .jpeg()
      .toBuffer()
    const { exif, xmp } = await sharp(photograph).metadata()
    expect([exif, xmp]).not.toContain(undefined)

    for (const file of await inTheShop((await sent(photograph)).id)) {
      const { exif, xmp, iptc, icc } = await sharp(file).metadata()
      expect({ exif, xmp, iptc, icc }).toEqual({ exif: undefined, xmp: undefined, iptc: undefined, icc: undefined })
      for (const note of ['SN-12345', 'Camera', 'garden']) expect(file.includes(note)).toBe(false)
    }
  })

  it('keeps its colours when the camera wrote them in the wide space of a phone, Display P3', async () => {
    const photograph = await plain(900, 600, '#ff0000').withIccProfile('p3').jpeg().toBuffer()
    const firstPixel = async (bytes: Buffer, options = {}) =>
      [...(await sharp(bytes, options).removeAlpha().raw().toBuffer()).subarray(0, 3)] as const
    // Who takes these numbers for the usual colours shows a pale red.
    expect((await firstPixel(photograph, { ignoreIcc: true }))[0]).toBeLessThan(240)

    for (const file of await inTheShop((await sent(photograph)).id)) {
      const [red, green, blue] = await firstPixel(file)
      expect(red).toBeGreaterThan(250)
      expect(green).toBeLessThan(5)
      expect(blue).toBeLessThan(5)
    }
  })

  it('keeps its colours when one can see through it', async () => {
    const background = { r: 200, g: 20, b: 20, alpha: 0.5 }
    const glass = await sharp({ create: { width: 2000, height: 900, channels: 4, background } })
      .png()
      .toBuffer()

    for (const file of await inTheShop((await sent(glass)).id)) {
      const [red, green, blue, alpha] = await sharp(file).raw().toBuffer()
      for (const [is, was] of [
        [red, 200],
        [green, 20],
        [blue, 20],
        [alpha, 128],
      ]) {
        expect(Math.abs(is! - was!)).toBeLessThan(5)
      }
    }
  })

  it('goes to the end of its colour, and the version of the product stays', async () => {
    const [first, second] = [await sent(), await sent()]
    await takeAway(first.id)
    const third = await sent()

    expect(await rows()).toEqual([
      { id: second.id, place: 2, width: 900, height: 600 },
      { id: third.id, place: 3, width: 900, height: 600 },
    ])
    const { rows: products } = await pool.query('SELECT version FROM product WHERE id = $1', [colour.product_id])
    expect(products).toEqual([{ version: 1 }])
  })

  it('never shares its place with one that arrives at the same moment', async () => {
    const question = `SELECT id FROM product WHERE id = '${colour.product_id}' FOR UPDATE`
    const answers = await savesDuring(pool, question, [() => send(jpeg, 'image/jpeg'), () => send(jpeg, 'image/jpeg')])

    expect(answers.map(({ statusCode }) => statusCode)).toEqual([201, 201])
    expect((await rows()).map(({ place }) => place)).toEqual([1, 2])
  })

  it('waits in line while another one is made', async () => {
    let atOnce = 0
    let sending = true
    const answers = Promise.all([sent(), sent(), sent()]).finally(() => (sending = false))
    while (sending) {
      // `queue` still counts a picture for a moment when `process` already does.
      atOnce = Math.max(atOnce, sharp.counters().process)
      await new Promise(setImmediate)
    }

    expect(await answers).toHaveLength(3)
    expect(atOnce).toBe(1)
  })

  it('is refused when its shop has three in the line already, and leaves nothing', async () => {
    const first = sent(slow)
    await expect.poll(() => sharp.counters().process, { interval: 5 }).toBe(1)
    const others = await Promise.all(Array.from({ length: 7 }, () => send(jpeg, 'image/jpeg')))

    await first
    expect(others.map(({ statusCode }) => statusCode).sort()).toEqual([201, 201, 503, 503, 503, 503, 503])
    expect(await rows()).toHaveLength(3)
    // The line is free again.
    await sent()
  })

  it('is left out when its sender has gone before its turn', async () => {
    const { port } = app.getHttpServer().address() as AddressInfo
    const first = sent(slow)
    await expect.poll(() => sharp.counters().process, { interval: 5 }).toBe(1)
    const path = `/api/admin/ziwi/colours/${colour.id}/pictures`
    const headers = { 'content-type': 'image/jpeg', 'content-length': jpeg.length }
    const impatient = request({ host: '127.0.0.1', port, method: 'POST', path, headers })
    const gone = new Promise((resolve) => impatient.on('error', resolve))
    impatient.end(jpeg)
    // Time enough to stand in the line. The slow one is not ready yet.
    await new Promise((resolve) => setTimeout(resolve, 200))
    expect(sharp.counters().process).toBe(1)
    impatient.destroy(new Error('It took too long.'))
    await gone

    const last = await sent()
    expect((await rows()).map(({ id }) => id)).toEqual([(await first).id, last.id])
  })

  it('stays with its files when its row was kept, and only the answer of the database got lost', async () => {
    const database = app.get(Database)
    const save = database.save.bind(database)
    vi.spyOn(database, 'save').mockImplementationOnce(async (field, work) => {
      await save(field, work)
      throw new Error('The connection broke.')
    })

    expect((await send(jpeg, 'image/jpeg')).statusCode).toBe(500)
    const [kept] = await rows()
    expect((await inTheShop(kept!.id)).every(({ length }) => length > 0)).toBe(true)
    expect((await app.inject(`/api/shop/ziwi/pictures/${kept!.id}/400.webp`)).statusCode).toBe(200)
  })

  it('loses its row first: when the files cannot go, a second try takes them away', async () => {
    const { id } = await sent()
    vi.spyOn(app.get(PictureStore), 'takeAway').mockRejectedValueOnce(new Error('Another program holds the file.'))

    expect((await takeAway(id)).statusCode).toBe(500)
    expect(await rows()).toEqual([])
    expect(existsSync(fileOf(id, 'sent'))).toBe(true)
    expect((await takeAway(id)).statusCode).toBe(404)
    expect(existsSync(path.join(folder, id))).toBe(false)
  })

  it('is gone from the disk and from its addresses once it was taken away', async () => {
    const { id } = await sent()
    const { id: other } = await sent()
    const answer = await takeAway(id)

    expect([answer.statusCode, answer.body]).toEqual([204, ''])
    expect(existsSync(path.join(folder, id))).toBe(false)
    expect((await rows()).map(({ id }) => id)).toEqual([other])
    for (const place of PLACES) {
      const gone = await app.inject(`/api/${place}/ziwi/pictures/${id}/400.webp`)
      expect(gone.statusCode).toBe(404)
      expect(gone.headers['content-type']).toMatch(/^application\/problem\+json/)
      // A browser would keep "not found" for a year.
      expect(gone.headers).not.toHaveProperty('cache-control')
      expect((await app.inject(`/api/${place}/ziwi/pictures/${other}/400.webp`)).statusCode).toBe(200)
    }
    expect((await takeAway(id)).statusCode).toBe(404)
  })

  it('is gone also when somebody is reading it at that moment', async () => {
    const { id } = await sent()
    const reader = await open(fileOf(id, '1600.webp'))
    try {
      expect((await takeAway(id)).statusCode).toBe(204)
      expect(existsSync(path.join(folder, id))).toBe(false)
    } finally {
      await reader.close()
    }
  })

  it('is taken away once when two do it at the same moment', async () => {
    const { id } = await sent()
    const question = `SELECT id FROM picture WHERE id = '${id}' FOR UPDATE`
    const answers = await savesDuring(pool, question, [() => takeAway(id), () => takeAway(id)])

    expect(answers.map(({ statusCode }) => statusCode).sort()).toEqual([204, 404])
    expect(existsSync(path.join(folder, id))).toBe(false)
  })

  it('gives no other file away, whatever stands in its address', async () => {
    const { id } = await sent()
    const { id: other } = await sent()
    const { port } = app.getHttpServer().address() as AddressInfo
    // `inject` and `fetch` make `..` and `%2e%2e` go away before they ask. This sends each address as it stands here.
    const ask = async (method: string, address: string) => {
      const answer = await new Promise<IncomingMessage>((resolve, reject) => {
        request({ host: '127.0.0.1', port, method, path: address }, resolve).on('error', reject).end()
      })
      answer.resume()
      return answer
    }
    const refuses = async (method: string, address: string) => {
      const { statusCode, headers } = await ask(method, address)
      // 414: a part of an address has at most 100 characters, here as everywhere.
      expect([400, 404, 414], `${method} ${address}`).toContain(statusCode)
      expect(headers['content-type'], address).toMatch(/^application\/problem\+json/)
      expect(headers, address).not.toHaveProperty('cache-control')
    }

    const up = ['..', '%2e%2e', '..%2f', '%2e%2e%2f%2e%2e', '..\\', '..%5c', '%00', '.', '%20']
    const ids = [...up, ...up.map((wrong) => `${wrong}${id}`), `${id}%00`, `${other}%2f..%2f${id}`, id.toUpperCase()]
    const names = ['sent', 'sent.webp', '..%2fsent.webp', '401.webp', '4e2.webp', '400', '400.jpg', '400%00.webp']
    for (const long of ['a'.repeat(100), 'a'.repeat(5_000)]) {
      ids.push(long)
      names.push(`${long}.webp`)
    }
    for (const wrong of ids) {
      for (const place of PLACES) await refuses('GET', `/api/${place}/ziwi/pictures/${wrong}/400.webp`)
      await refuses('DELETE', `/api/admin/ziwi/pictures/${wrong}`)
    }
    for (const wrong of names) {
      for (const place of PLACES) await refuses('GET', `/api/${place}/ziwi/pictures/${id}/${wrong}`)
    }
    expect((await ask('GET', `/api/shop/ziwi/pictures/${id}/400.webp`)).statusCode).toBe(200)
  })
})
