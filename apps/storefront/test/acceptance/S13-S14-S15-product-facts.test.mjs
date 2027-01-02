// The page shows the model, the fit, the fabric, the care and the origin, and says nothing about a fact that is missing.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { after, before, describe, test } from 'node:test'

import { startApi } from '../../../api/test/support/running-api.mjs'
import { startShop } from '../shop.mjs'

// A kept page outlives a restart of the shop. A new word in each run gives addresses that nobody has asked for.
const word = randomBytes(4).toString('hex')
const textsOf = (language) =>
  JSON.parse(readFileSync(new URL(`../../messages/${language}.json`, import.meta.url), 'utf8')).Facts

const api = await startApi()

describe(
  'the page shows the model, the fit, the fabric, the care and the origin',
  { skip: api === null && 'no database answers' },
  () => {
    let shop
    before(async () => {
      shop = await startShop({ API_URL: api.origin })
      await api.fill('first', word)
      await api.fill('second', word)
    })
    after(async () => {
      shop?.stop()
      await api.close()
    })

    const ask = async (path, options) => {
      const answer = await fetch(`${api.origin}/api/admin/ziwi/${path}`, options)
      assert.equal(answer.status, 200, await answer.clone().text())
      return await answer.json()
    }
    /** The lines of facts on a page, each with its title: what a reader sees, with one kind of space. */
    async function factsOn(address) {
      const response = await fetch(`${shop.origin}/ziwi/${address}`)
      assert.equal(response.status, 200)
      const html = (await response.text()).replaceAll(/<script[\s\S]*?<\/script>/g, '')
      const plain = (part) =>
        part
          .replaceAll(/<[^>]*>/g, '')
          .replaceAll(/[\u200e\u200f]/g, '')
          .replaceAll(/\s+/g, ' ')
          .trim()
      const lines = [...html.matchAll(/<dt[^>]*>(.*?)<\/dt><dd[^>]*>(.*?)<\/dd>/gs)]
      return { html, lines: Object.fromEntries(lines.map(([, title, value]) => [plain(title), plain(value)])) }
    }

    test('all of them in the three languages, the fabric as on a label and the care in the main language where it is missing', async () => {
      const { sizes } = await ask('sizes')
      const list = await ask('products')
      const { id } = list.products.find(({ texts }) => texts.some(({ name }) => name === `Merino crew-neck ${word}`))
      const product = await ask(`products/${id}`)
      const [navy, ...others] = product.colours
      const facts = {
        fit: 'relaxed',
        fabric: [
          { fibre: 'polyamide', percent: 20 },
          { fibre: 'wool', percent: 80 },
        ],
        lining: [{ fibre: 'viscose', percent: 100 }],
        care: [
          { language: 'ar', text: 'يُغسل باليد.' },
          { language: 'fr', text: null },
          { language: 'en', text: 'Wash by hand.\nDry flat.' },
        ],
        origin: 'PT',
      }
      const model = { height: 178, sizeId: sizes.find(({ name }) => name === 'S').id }
      const body = JSON.stringify({ ...product, facts, colours: [{ ...navy, model }, ...others] })
      await ask(`products/${id}`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body })

      for (const { place, fit, fabric, lining, care, origin, wears } of [
        {
          place: 'tn/ar',
          fit: 'قصة مريحة',
          fabric: '80% صوف، 20% بولياميد',
          lining: '100% فسكوز',
          care: 'يُغسل باليد.',
          origin: 'البرتغال',
          wears: 'الطول 178 سم، والمقاس في الصورة \u2068S\u2069.',
        },
        {
          place: 'fr/fr',
          fit: 'Coupe ample',
          fabric: '80 % laine, 20 % polyamide',
          lining: '100 % viscose',
          care: 'Wash by hand. Dry flat.',
          origin: 'Portugal',
          wears: 'Le mannequin mesure 178 cm et porte la taille \u2068S\u2069.',
        },
        {
          place: 'gb/en',
          fit: 'Relaxed fit',
          fabric: '80% wool, 20% polyamide',
          lining: '100% viscose',
          care: 'Wash by hand. Dry flat.',
          origin: 'Portugal',
          wears: 'The model is 178 cm tall and wears size \u2068S\u2069.',
        },
      ]) {
        const t = textsOf(place.slice(-2))
        const { html, lines } = await factsOn(`${place}/products/merino-crew-neck-${word}-navy`)
        assert.deepEqual(lines, {
          [t.fit]: fit,
          [t.model]: wears,
          [t.fabric]: fabric,
          [t.lining]: lining,
          [t.care]: care,
          [t.origin]: origin,
        })
        assert.equal(/<span lang="en" dir="ltr">Wash by hand/.test(html), place === 'fr/fr', place)
      }

      // The model wears navy. In the other colour nobody was measured.
      const { lines } = await factsOn(`gb/en/products/merino-crew-neck-${word}-sand`)
      assert.deepEqual(
        Object.keys(lines),
        ['fit', 'fabric', 'lining', 'care', 'origin'].map((key) => textsOf('en')[key]),
      )
    })

    test('a size from one number to another in its own direction, also in an Arabic sentence', async () => {
      const { sizes: known } = await ask('sizes')
      const put = (path, body) =>
        ask(path, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
      const { sizes } = await put('sizes', { sizes: [...known, { name: '38-40' }] })
      const list = await ask('products')
      const { id } = list.products.find(({ texts }) => texts.some(({ name }) => name === `Merino crew-neck ${word}`))
      const product = await ask(`products/${id}`)
      const model = { height: 178, sizeId: sizes.find(({ name }) => name === '38-40').id }
      const colours = product.colours.map((colour, at) => (at === 1 ? { ...colour, model } : colour))
      await put(`products/${id}`, { ...product, colours })

      const { lines } = await factsOn(`tn/ar/products/merino-crew-neck-${word}-sand`)
      // Between these two signs the browser keeps the order. Without them the Arabic letters before it make it "40-38".
      assert.equal(lines[textsOf('ar').model], 'الطول 178 سم، والمقاس في الصورة \u206838-40\u2069.')
    })

    test('nothing, not even a title, about a fact that is missing', async () => {
      for (const language of ['ar', 'fr', 'en']) {
        const t = textsOf(language)
        const { html, lines } = await factsOn(
          `gb/${language}/products/${encodeURIComponent(`kaftan-قفطان-${word}-white`)}`,
        )
        assert.deepEqual(lines, {})
        for (const title of [t.title, t.fabric, t.lining, t.care, t.origin])
          assert.ok(!html.includes(`>${title}<`), title)
      }
    })
  },
)
