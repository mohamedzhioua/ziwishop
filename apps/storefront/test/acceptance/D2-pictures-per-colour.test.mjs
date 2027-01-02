// D2: pictures for each colour. They go the whole way: into the built API, through the built shop at its own address, into a
// real browser, which chooses the file that fits its screen. A product that staff show, with its picture: `../step-2.test.mjs`.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { request } from 'node:http'
import { after, before, describe, test } from 'node:test'
import { setTimeout as sleep } from 'node:timers/promises'

import { startApi } from '../../../api/test/support/running-api.mjs'
import { openBrowser } from '../browser.mjs'
import { startShop } from '../shop.mjs'

// A kept page outlives a restart of the shop. A new word in each run gives addresses that nobody has asked for.
const word = randomBytes(4).toString('hex')
const navy = `/products/merino-crew-neck-${word}-navy`
const sand = `/products/merino-crew-neck-${word}-sand`
const white = `/products/kaftan-قفطان-${word}-white`
const api = await startApi()

describe(
  'a picture added to one colour shows under that colour and not under another',
  {
    skip: api === null && 'no database answers',
  },
  () => {
    let browser
    let shop
    /** The pictures of the navy colour, and the one of the kaftan, in the order of the shop: `[id, width, height]`. */
    let ofNavy
    let ofWhite

    const picturesOf = async (path) => {
      const answer = await fetch(`${api.origin}/api/shop/ziwi${encodeURI(path)}?country=gb&language=en`)
      const { colour } = await answer.json()
      return colour.pictures.map(({ path, width, height }) => [path.split('/').at(-1), width, height])
    }
    const idOf = async (name, place) => {
      const { products } = await (await fetch(`${api.origin}/api/admin/ziwi/products`)).json()
      const { id } = products.find(({ texts }) => texts.some((text) => text.name === name))
      return (await (await fetch(`${api.origin}/api/admin/ziwi/products/${id}`)).json()).colours[place].id
    }
    /** Each picture of a product on a page of the shop, as the server sends it. */
    const shownAt = async (path) => {
      const response = await fetch(`${shop.origin}${encodeURI(path)}`)
      assert.equal(response.status, 200, path)
      const tags = (await response.text()).match(/<img[^>]*>/g) ?? []
      return tags.map((tag) =>
        Object.fromEntries(
          [...tag.matchAll(/ ([\w-]+)="([^"]*)"/gi)].map(([, name, value]) => [name.toLowerCase(), value]),
        ),
      )
    }

    before(async () => {
      browser = await openBrowser()
      shop = await startShop({ API_URL: api.origin })
      await api.fill('first', word)
      await api.fill('second', word)
      const navyId = await idOf(`Merino crew-neck ${word}`, 0)
      await api.addPicture(navyId, 1700, 2125)
      await api.addPicture(navyId, 1700, 2125)
      ofNavy = await picturesOf(navy)
      ofWhite = await picturesOf(white)
    })
    after(async () => {
      await browser?.close()
      shop?.stop()
      await api.close()
    })

    test('each colour shows its own pictures, in their order, with their true size and a text in the language of the page', async () => {
      assert.equal(ofNavy.length, 3)
      for (const [home, name] of [
        ['/ziwi/tn/ar', `كنزة ميرينو بياقة مستديرة ${word} – كحلي`],
        ['/ziwi/fr/fr', `Pull col rond en mérinos ${word} – Bleu marine`],
        ['/ziwi/gb/en', `Merino crew-neck ${word} – Navy`],
      ]) {
        const shown = await shownAt(`${home}${navy}`)
        assert.deepEqual(
          shown.map(({ src, width, height, alt }) => [src, Number(width), Number(height), alt]),
          ofNavy.map(([id, width, height]) => [`/api/shop/ziwi/pictures/${id}/1600.webp`, width, height, name]),
        )
        // The first one is what a buyer waits for. The others come when they are near.
        assert.deepEqual(
          shown.map(({ loading, fetchpriority }) => [loading, fetchpriority]),
          [
            ['eager', 'high'],
            ['lazy', undefined],
            ['lazy', undefined],
          ],
        )
      }

      const [other, ...more] = await shownAt(`/ziwi/gb/en${sand}`)
      assert.deepEqual([other.alt, more], [`Merino crew-neck ${word} – Sand`, []])
      assert.ok(ofNavy.every(([id]) => !other.src.includes(id)))
      // Neither name of the kaftan is there in French.
      const [french] = await shownAt(`/ziwi/fr/fr${white}`)
      assert.deepEqual([french.alt, french.lang, french.dir], [`Kaftan قفطان ${word} – White`, 'en', 'ltr'])
    })

    test('a picture comes from the address of the shop, and a browser may keep it for a year', async () => {
      for (const width of [400, 800, 1200, 1600]) {
        const file = await fetch(`${shop.origin}/api/shop/ziwi/pictures/${ofNavy[1][0]}/${width}.webp`)
        assert.deepEqual([file.status, file.headers.get('content-type')], [200, 'image/webp'])
        assert.match(file.headers.get('cache-control'), /\bpublic\b.*\bmax-age=31536000\b.*\bimmutable\b/)
        assert.equal(file.headers.get('set-cookie'), null)
      }
    })

    test('the shop passes on the questions of a buyer and nothing of the admin, and makes no sizes itself', async () => {
      // `fetch` evens out the dots before it asks. This asks for exactly the path that is given.
      const ask = (path) =>
        new Promise((resolve, reject) => {
          const { hostname, port } = new URL(shop.origin)
          const asked = request({ hostname, port, path }, (response) => {
            let body = ''
            response.setEncoding('utf8')
            response.on('data', (chunk) => (body += chunk))
            response.on('end', () => resolve({ status: response.statusCode, body }))
          })
          asked.on('error', reject).end()
        })

      const list = await ask('/api/shop/ziwi/addresses')
      assert.deepEqual(
        [list.status, Object.keys(JSON.parse(list.body))],
        [200, ['colours', 'newPages', 'categories', 'collections']],
      )
      // What the API says of a wrong question arrives as it is.
      const wrong = await ask('/api/shop/ziwi/products/x?country=de&language=en')
      assert.deepEqual([wrong.status, JSON.parse(wrong.body).type], [400, '/problems/wrong-value'])

      const [id] = ofNavy[0]
      for (const path of [
        '/api/admin/ziwi/products',
        `/api/admin/ziwi/pictures/${id}/400.webp`,
        '/api/health/ready',
        '/api/shop',
        '/api/shopkeeper/products',
        '/api/shop/../admin/ziwi/products',
        '/api/shop/%2e%2e/admin/ziwi/products',
        '/api/shop/..%2fadmin/ziwi/products',
        '/api/shop/..%5cadmin/ziwi/products',
        String.raw`/api/shop/..\admin/ziwi/products`,
        '/api/shop//../../admin/ziwi/products',
        `/ziwi/tn/ar/api/shop/ziwi/pictures/${id}/400.webp`,
      ]) {
        const answer = await ask(path)
        assert.ok([307, 308, 400, 404].includes(answer.status), `${path}: ${answer.status}`)
        assert.ok(!answer.body.includes('MERINO-NAVY'), path)
      }
      for (const path of [
        `/_next/image?url=${encodeURIComponent(`/api/shop/ziwi/pictures/${id}/1600.webp`)}&w=640&q=75`,
        `/_next/image?url=${encodeURIComponent('/sample/hero.jpg')}&w=640&q=75`,
      ]) {
        assert.equal((await ask(path)).status, 404, path)
      }
    })

    test('a colour whose last picture was taken away has no page and is not in the list of pages', async () => {
      /** The list of pages, with each further list that it names. */
      const list = async () => {
        const read = async (address) => await (await fetch(address)).text()
        const first = await read(`${shop.origin}/ziwi/sitemap.xml`)
        const more = [...first.matchAll(/<loc>([^<]*\.xml)<\/loc>/g)].map(([, address]) => read(address))
        return [first, ...(await Promise.all(more))].join('')
      }
      const address = encodeURI(white)
      assert.ok((await list()).includes(address))
      const { status } = await fetch(`${api.origin}/api/admin/ziwi/pictures/${ofWhite[0][0]}`, { method: 'DELETE' })
      assert.equal(status, 204)

      // A page of the French country in English: nobody has opened it before.
      assert.equal((await fetch(`${shop.origin}/ziwi/fr/en${address}`)).status, 404)
      const after = await list()
      assert.ok(!after.includes(address))
      assert.ok(after.includes(navy)) // so it is a list, and no page that says "error"
    })

    /** Opens a colour on such a screen: the width of each picture on the page, and the file that the browser took for it. */
    const lookAt = async (path, screen) => {
      const context = await browser.newContext(screen)
      context.setDefaultTimeout(60_000) // the whole check may keep the computer busy
      const page = await context.newPage()
      await page.goto(`${shop.origin}${path}`)
      const pictures = page.getByRole('main').getByRole('img')
      const taken = await pictures.evaluateAll((all) =>
        Promise.all(
          all.map(async (image) => {
            image.loading = 'eager'
            await image.decode()
            return { width: Math.round(image.clientWidth), file: Number(image.currentSrc.match(/\/(\d+)\.webp$/)[1]) }
          }),
        ),
      )
      return { pictures, taken, close: () => context.close() }
    }

    test('a phone fetches a small file and a wide screen a big one', async () => {
      const phone = { isMobile: true, hasTouch: true }
      for (const [screen, width, file] of [
        [{ viewport: { width: 360, height: 740 }, deviceScaleFactor: 2, ...phone }, 360, 800],
        [{ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, ...phone }, 390, 1200],
        // A tablet shows two beside each other.
        [{ viewport: { width: 820, height: 1180 }, deviceScaleFactor: 2, ...phone }, 409, 1200],
        [{ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }, 432, 1200],
        [{ viewport: { width: 2560, height: 1440 }, deviceScaleFactor: 2 }, 768, 1600],
      ]) {
        const { taken, close } = await lookAt(`/ziwi/gb/en${navy}`, screen)
        await close()
        for (const one of taken) {
          assert.ok(Math.abs(one.width - width) <= 1, `${one.width} pixels wide, not ${width}`)
          assert.equal(one.file, file, `on ${screen.viewport.width} pixels`)
        }
      }
      // The only picture of a colour stands over both columns.
      const { taken, close } = await lookAt(`/ziwi/gb/en${sand}`, { viewport: { width: 1440, height: 900 } })
      await close()
      assert.deepEqual(taken, [{ width: 864, file: 1200 }])
    })

    test('on a phone one picture stands beside the other and a swipe goes to the next, in Arabic to the other side; the page itself never moves sideways', async () => {
      for (const [home, side] of [
        ['/ziwi/gb/en', 1],
        ['/ziwi/tn/ar', -1],
      ]) {
        const { pictures, close } = await lookAt(`${home}${navy}`, {
          viewport: { width: 390, height: 844 },
          isMobile: true,
          hasTouch: true,
          javaScriptEnabled: false,
        })
        const places = () =>
          pictures.evaluateAll((all) => all.map((image) => Math.round(image.getBoundingClientRect().x)))
        assert.deepEqual(await places(), [0, side * 390, side * 780])
        // A push of a little more than half of the way: it stops at the whole picture.
        await pictures.first().evaluate((image, by) => image.closest('[role=group]').scrollBy({ left: by }), side * 230)
        for (let tries = 0; tries < 100 && (await places())[1] !== 0; tries += 1) await sleep(100)
        assert.deepEqual(await places(), [side * -390, 0, side * 390])
        const wide = await pictures.first().evaluate((image) => image.ownerDocument.documentElement.scrollWidth)
        assert.equal(wide, 390)
        await close()
      }
    })

    test('the keyboard stands on the row of pictures, and an arrow leads to the next one', async () => {
      for (const [home, name, key] of [
        ['/ziwi/gb/en', 'Product pictures', 'ArrowRight'],
        ['/ziwi/tn/ar', 'صور المنتج', 'ArrowLeft'],
      ]) {
        const { pictures, close } = await lookAt(`${home}${navy}`, { viewport: { width: 390, height: 844 } })
        const page = pictures.page()
        const row = page.getByRole('group', { name })
        assert.equal(await row.getAttribute('tabindex', { timeout: 10_000 }), '0')
        await row.focus()
        await page.keyboard.press(key)
        const next = () => pictures.nth(1).evaluate((image) => Math.round(image.getBoundingClientRect().x))
        for (let tries = 0; tries < 100 && (await next()) !== 0; tries += 1) await sleep(100)
        assert.equal(await next(), 0, home)
        await close()
      }
      // One picture alone does not move, so the keyboard does not stop there.
      const { pictures, close } = await lookAt(`/ziwi/gb/en${sand}`, { viewport: { width: 390, height: 844 } })
      assert.equal(await pictures.page().getByRole('group', { name: 'Product pictures' }).count(), 0)
      await close()
    })
  },
)
