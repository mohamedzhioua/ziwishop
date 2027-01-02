// S12 and D16: staff make a size guide and name it on a product, and the page of that product shows the measures of the garment.
// How staff write one in the admin, and how it opens on a phone, is seen in a real browser, in `../step-2.test.mjs`.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { after, before, describe, test } from 'node:test'

import { startApi } from '../../../api/test/support/running-api.mjs'
import { startShop } from '../shop.mjs'

// A kept page outlives a restart of the shop. A new word in each run gives addresses that nobody has asked for.
const word = randomBytes(4).toString('hex')
const texts = (language) =>
  JSON.parse(readFileSync(new URL(`../../messages/${language}.json`, import.meta.url), 'utf8'))
const inEach = (ar, fr, en) => Object.entries({ ar, fr, en }).map(([language, name]) => ({ language, name }))

/** What stands between the tags, with the kinds of space evened out. */
const wordsOf = (html) =>
  html
    .replaceAll(/<!--.*?-->/g, '')
    .replaceAll(/<[^>]*>/g, ' ')
    .replaceAll(/\s+/g, ' ')
    .trim()

const api = await startApi()

describe(
  'the size guide shows the garment measurements of this product',
  { skip: api === null && 'no database answers' },
  () => {
    let shop
    /** Asks a route of the admin. With a body it saves. */
    async function admin(path, body, method = 'PUT') {
      const options = body && { method, body: JSON.stringify(body), headers: { 'content-type': 'application/json' } }
      const response = await fetch(`${api.origin}/api/admin/ziwi/${path}`, options)
      assert.ok(response.ok, `${path}: ${response.status} ${response.ok ? '' : await response.text()}`)
      return response.json()
    }
    /** The part of a page that opens with "Size guide". Undefined: it has none. */
    async function guideAt(place, address) {
      const response = await fetch(`${shop.origin}${place}/products/${address}`)
      assert.equal(response.status, 200)
      const { sizeGuide } = texts(place.slice(-2)).Product
      return [...(await response.text()).matchAll(/<details[\s\S]*?<\/details>/g)]
        .map(([html]) => html)
        .find((html) => wordsOf(html).startsWith(sizeGuide))
    }

    before(async () => {
      shop = await startShop({ API_URL: api.origin })
      await api.fill('first', word)
      await api.fill('second', word)

      const { sizes } = await admin('sizes')
      const measure = (names, millimetres) => ({
        texts: names,
        measurements: Object.entries(millimetres).map(([size, millimetres]) => ({
          sizeId: sizes.find(({ name }) => name === size).id,
          millimetres,
        })),
      })
      const guide = await admin(
        'size-guides',
        {
          texts: inEach('كنزات', 'Pulls', 'Knitwear'),
          measures: [
            measure(inEach('عرض الصدر', 'Largeur de poitrine', 'Chest width'), { S: 520, M: 545, L: 1040, XL: 1080 }),
            // Nobody has written its French name yet, and nobody has measured the L.
            measure(inEach('الطول', null, 'Length'), { S: 680, M: 700, L: null, XL: 740 }),
          ],
        },
        'POST',
      )
      const { products } = await admin('products')
      const knit = products.find(({ colours }) => colours.length === 2)
      const { version, texts, colours } = await admin(`products/${knit.id}`)
      await admin(`products/${knit.id}`, { version, texts, colours, sizeGuideId: guide.id })
    })
    after(async () => {
      shop?.stop()
      await api?.close()
    })

    test('as a table in centimetres, in each language, for the sizes that the product has', async () => {
      for (const { place, name, columns, rows } of [
        {
          place: '/ziwi/gb/en',
          name: 'Knitwear',
          columns: ['Chest width', 'Length'],
          rows: ['S 52 cm 68 cm', 'M 54.5 cm 70 cm'],
        },
        {
          place: '/ziwi/fr/fr',
          name: 'Pulls',
          columns: ['Largeur de poitrine', 'Length'],
          rows: ['S 52 cm 68 cm', 'M 54,5 cm 70 cm'],
        },
        {
          place: '/ziwi/tn/ar',
          name: 'كنزات',
          columns: ['عرض الصدر', 'الطول'],
          rows: ['S 52 سم 68 سم', 'M 54,5 سم 70 سم'],
        },
      ]) {
        const { Product } = texts(place.slice(-2))
        const html = await guideAt(place, `merino-crew-neck-${word}-navy`)
        assert.ok(html, `${place}: no size guide`)

        assert.ok(
          wordsOf(html).includes(Product.sizeGuideAbout),
          `${place}: it does not say that it measures the garment`,
        )
        assert.equal(wordsOf(html.match(/<caption[\s\S]*?<\/caption>/)[0]), name)
        const headsOf = (scope) =>
          [...html.matchAll(new RegExp(`<th scope="${scope}"[\\s\\S]*?</th>`, 'g'))].map(([head]) => wordsOf(head))
        assert.deepEqual(headsOf('col'), [Product.size, ...columns])
        // No XL: the guide has it, this product does not.
        assert.deepEqual(headsOf('row'), ['S', 'M', 'L'])
        const [, ...lines] = [...html.matchAll(/<tr[\s\S]*?<\/tr>/g)].map(([row]) => wordsOf(row))
        // The dash is for the eye. A screen reader reads the words.
        const unit = place === '/ziwi/tn/ar' ? 'سم' : 'cm'
        assert.deepEqual(lines, [...rows, `L 104 ${unit} – ${Product.notMeasured}`])
      }
      // The name that is there in English only says so.
      assert.match(
        await guideAt('/ziwi/fr/fr', `merino-crew-neck-${word}-navy`),
        /<span lang="en" dir="ltr">Length<\/span>/,
      )
    })

    test('on the page of each of its colours, and on no page of a product that names none', async () => {
      assert.ok(await guideAt('/ziwi/gb/en', `merino-crew-neck-${word}-sand`))
      assert.equal(await guideAt('/ziwi/gb/en', encodeURIComponent(`kaftan-قفطان-${word}-white`)), undefined)
    })
  },
)
