// S22, second part: the facts of a product for search engines, as Google asks for them (docs/architecture/storefront-design.md).
// Price and "in stock" have a test of their own, `S22-price-and-stock.test.mjs`. In this one nobody can buy yet.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { after, before, describe, test } from 'node:test'

import { startApi } from '../../../api/test/support/running-api.mjs'
import { startShop } from '../shop.mjs'

// A kept page outlives a restart of the shop. A new word in each run gives addresses that nobody has asked for.
const word = randomBytes(4).toString('hex')
const navy = `/products/merino-crew-neck-${word}-navy`
const sand = `/products/merino-crew-neck-${word}-sand`
const white = `/products/${encodeURIComponent(`kaftan-قفطان-${word}-white`)}`
const api = await startApi()

describe(
  'the product page carries name, pictures, colours and sizes for search engines; a hidden product has no page and is not in the list of pages',
  { skip: api === null && 'no database answers' },
  () => {
    let shop
    let crewNeck
    let kaftan

    const ask = async (path, method = 'GET', body) => {
      const headers = body && { 'content-type': 'application/json' }
      const answer = await fetch(`${api.origin}/api/admin/ziwi/${path}`, {
        method,
        headers,
        body: JSON.stringify(body),
      })
      assert.equal(answer.status, 200, await answer.clone().text())
      return await answer.json()
    }
    const productNamed = async (name) => {
      const { products } = await ask('products')
      return await ask(`products/${products.find(({ texts }) => texts.some((text) => text.name === name)).id}`)
    }
    /** The facts in a page of the shop. They stand there once, in what the server sends. */
    const factsAt = async (path, headers = {}) => {
      const response = await fetch(new URL(path, shop.origin), { headers })
      assert.equal(response.status, 200, path)
      const html = await response.text()
      const blocks = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)]
      assert.equal(blocks.length, 1, path)
      const group = JSON.parse(blocks[0][1])
      return {
        html,
        group,
        // Those of the page stand there in full, those of another colour only as an address.
        inFull: group.hasVariant.filter((variant) => variant['@type'] === 'Product'),
        elsewhere: group.hasVariant.filter((variant) => variant['@type'] !== 'Product'),
      }
    }
    /** Every address in the facts, but for those that name a word of schema.org. */
    const addressesIn = (value) => {
      if (typeof value === 'string') return /^(https?:)?\//.test(value) && !value.includes('schema.org') ? [value] : []
      return value && typeof value === 'object' ? Object.values(value).flatMap(addressesIn) : []
    }

    before(async () => {
      shop = await startShop({ API_URL: api.origin })
      await api.fill('first', word)
      await api.fill('second', word)
      crewNeck = await productNamed(`Merino crew-neck ${word}`)
      await api.addPicture(crewNeck.colours[0].id)
      const fabric = [
        { fibre: 'polyamide', percent: 20 },
        { fibre: 'wool', percent: 80 },
      ]
      crewNeck = await ask(`products/${crewNeck.id}`)
      await ask(`products/${crewNeck.id}`, 'PUT', { ...crewNeck, facts: { ...crewNeck.facts, fabric } })
      // In Tunisia the large navy one has no price, so nobody can buy it there.
      await api.run(`DELETE FROM price WHERE currency = 'TND'
        AND variant_id IN (SELECT id FROM variant WHERE code ILIKE 'MERINO-NAVY-L-%')`)
      kaftan = await productNamed(`Kaftan قفطان ${word}`)
    })
    after(async () => {
      shop?.stop()
      await api.close()
    })

    test('in the language of the page, with the sizes that its country sells, all pictures of its colour, and the other colours by their address', async () => {
      for (const { home, name, text, material, colour, sizes } of [
        {
          home: '/ziwi/tn/ar',
          name: 'كنزة ميرينو بياقة مستديرة',
          text: 'حياكة ناعمة',
          material: 'صوف/بولياميد',
          colour: 'كحلي',
          sizes: ['S', 'M'],
        },
        {
          home: '/ziwi/fr/fr',
          name: 'Pull col rond en mérinos',
          text: 'Une maille fine',
          material: 'laine/polyamide',
          colour: 'Bleu marine',
          sizes: ['S', 'M', 'L'],
        },
        {
          home: '/ziwi/gb/en',
          name: 'Merino crew-neck',
          text: 'A fine knit',
          material: 'wool/polyamide',
          colour: 'Navy',
          sizes: ['S', 'M', 'L'],
        },
      ]) {
        const { html, group, inFull, elsewhere } = await factsAt(`${home}${navy}`)

        assert.match(group['@context'], /^https:\/\/schema\.org\/?$/)
        assert.equal(group['@type'], 'ProductGroup')
        assert.equal(group.name, `${name} ${word}`)
        assert.ok(group.description.startsWith(text), group.description)
        assert.equal(group.brand.name, 'ZIWI')
        assert.equal(group.material, material)
        assert.deepEqual(group.variesBy.toSorted(), ['https://schema.org/color', 'https://schema.org/size'])

        assert.deepEqual(
          inFull.map(({ size }) => size),
          sizes,
          home,
        )
        assert.deepEqual(
          inFull.map(({ sku }) => sku.toUpperCase()),
          sizes.map((size) => `MERINO-NAVY-${size}-${word}`.toUpperCase()),
        )
        // Google wants the name of a variant to say more than the one of its group.
        for (const one of inFull) {
          assert.equal(one.color, colour)
          for (const part of [group.name, colour, one.size]) assert.ok(one.name.includes(part), one.name)
        }
        const shown = [...html.matchAll(/<img[^>]* src="([^"]*)\/\d+\.webp"/g)].map(([, picture]) => picture)
        assert.equal(shown.length, 2)
        for (const { image } of inFull) {
          assert.deepEqual(
            image,
            shown.map((picture) => `${shop.origin}${picture}/1600.webp`),
          )
        }
        assert.deepEqual([...new Set(elsewhere.map(({ url }) => new URL(url).pathname))], [`${home}${sand}`])
      }
    })

    test('the pages of all colours, countries and languages name one product', async () => {
      const ids = []
      for (const path of [`/ziwi/tn/ar${navy}`, `/ziwi/gb/en${navy}`, `/ziwi/gb/en${sand}`]) {
        ids.push((await factsAt(path)).group.productGroupID)
      }
      assert.ok(ids[0])
      assert.equal(new Set(ids).size, 1)
      assert.notEqual((await factsAt(`/ziwi/gb/en${white}`)).group.productGroupID, ids[0])
    })

    test('every address in them opens and begins with the address of the shop, not with the one that the first visitor asked for', async () => {
      // Nobody has opened this page before, so it is made and kept for this visitor.
      const { group } = await factsAt(`/ziwi/gb/fr${navy}`, { 'x-forwarded-host': 'elsewhere.example' })
      const addresses = [...new Set(addressesIn(group))]

      assert.equal(addresses.length, 3, 'two pictures and the other colour')
      for (const address of addresses) {
        assert.ok(address.startsWith(`${shop.origin}/`), address)
        const answer = await fetch(address, { redirect: 'error' })
        assert.equal(answer.status, 200, address)
        const kind = address.endsWith('.webp') ? 'image/webp' : 'text/html'
        assert.ok(answer.headers.get('content-type').startsWith(kind), address)
        await answer.arrayBuffer()
      }
    })

    test('a name that holds the end of a script stays a name', async () => {
      const name = `Kaftan </script><script>alert("${word}")</script> <!-- & co`
      const texts = kaftan.texts.map((text) => (text.language === 'en' ? { ...text, name } : text))
      await ask(`products/${kaftan.id}`, 'PUT', { ...kaftan, texts })

      const { html, group, inFull } = await factsAt(`/ziwi/tn/en${white}`)
      assert.equal(group.name, name)
      assert.ok(inFull[0].name.startsWith(name))
      assert.ok(!html.includes('<script>alert('))
    })

    test('a hidden product has no page and is not in the list of pages', async () => {
      /** The list of pages, with each further list that it names. */
      const list = async () => {
        const read = async (address) => await (await fetch(address)).text()
        const first = await read(`${shop.origin}/ziwi/sitemap.xml`)
        const more = [...first.matchAll(/<loc>([^<]*\.xml)<\/loc>/g)].map(([, address]) => read(address))
        return [first, ...(await Promise.all(more))].join('')
      }
      assert.ok((await list()).includes(white))
      await ask(`products/${kaftan.id}/hide`, 'PUT')

      // Nobody has opened this page before. One that is kept shows the product for a minute more (docs/adr/0027).
      assert.equal((await fetch(`${shop.origin}/ziwi/fr/en${white}`)).status, 404)
      const after = await list()
      assert.ok(!after.includes(white))
      assert.ok(after.includes(navy))
    })
  },
)
