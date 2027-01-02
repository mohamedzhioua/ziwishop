// S22, first part: the list of pages for search engines. /ziwi/sitemap.xml names one for each country and language.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { after, before, describe, test } from 'node:test'

import { startApi } from '../../../api/test/support/running-api.mjs'
import { addCategory, addCollection, addProducts, putInto, putIntoCollection } from '../catalogue.mjs'
import { startShop } from '../shop.mjs'

const LANGUAGES = ['ar', 'fr', 'en']
const word = randomBytes(4).toString('hex')
const api = await startApi()

describe('the list of pages for search engines', { skip: api === null && 'no database answers' }, () => {
  let shop
  before(async () => {
    shop = await startShop({ API_URL: api.origin })
  })
  after(async () => {
    shop?.stop()
    await api.close()
  })

  const read = async (path, headers) => {
    const response = await fetch(`${shop.origin}${path}`, { headers })
    assert.equal(response.status, 200, path)
    return response.text()
  }
  /** Each address of the lists, with the same page in the other countries and languages as the list names them. */
  const list = async (headers = {}) => {
    const files = [...(await read('/ziwi/sitemap.xml', headers)).matchAll(/<sitemap><loc>([^<]*)<\/loc><\/sitemap>/g)]
    const homes = files.map(([, file]) => new URL(file).pathname.replace(/\/sitemap\.xml$/, ''))
    assert.deepEqual(
      homes.toSorted(),
      ['tn', 'fr', 'gb'].flatMap((c) => LANGUAGES.map((l) => `/ziwi/${c}/${l}`)).toSorted(),
    )
    const entries = []
    for (const [at, home] of homes.entries()) {
      const file = files[at][1]
      const text = await read(`${home}/sitemap.xml`, headers)
      for (const [, entry] of text.matchAll(/<url>(.*?)<\/url>/gs)) {
        const address = entry.match(/<loc>([^<]*)<\/loc>/)[1]
        const { origin, pathname } = new URL(address)
        assert.equal(origin, new URL(file).origin)
        const isHere = `${pathname}/`.startsWith(`${home}/`)
        assert.ok(isHere || pathname === '/ziwi', `${address} stands in ${file}`)
        const others = [...entry.matchAll(/ hreflang="([^"]*)" href="([^"]*)"/g)].map(([, to, at]) => [to, at])
        entries.push([address, Object.fromEntries(others)])
      }
    }
    assert.equal(new Set(entries.map(([address]) => address)).size, entries.length, 'an address stands there twice')
    return Object.fromEntries(entries)
  }
  /** What the list has for one page: an entry in each language of these countries, and each names all of them. */
  const everywhere = (path, countries = ['tn', 'fr', 'gb'], origin = shop.origin, extra = {}) => {
    const places = countries.flatMap((country) =>
      LANGUAGES.map((language) => [
        `${language}-${country.toUpperCase()}`,
        `${origin}/ziwi/${country}/${language}${encodeURI(path)}`,
      ]),
    )
    const named = { ...Object.fromEntries(places), ...extra }
    return Object.fromEntries(Object.values(named).map((address) => [address, named]))
  }
  // "/" asks for the country, so it is the one for everybody else.
  const homes = (origin) => everywhere('', undefined, origin, { 'x-default': `${origin}/ziwi` })

  test('the list for search engines holds "/", and the home page, New, every product page and every page of a category and of a collection in each country and language that has it, also of what was added after the build; each names the others, and every address in it opens', async () => {
    assert.deepEqual(await list(), homes(shop.origin))

    await api.fill('first', word)
    await api.fill('second', word)
    // In the United Kingdom the kaftan has no price, so it has no page there.
    await api.run(`DELETE FROM price WHERE currency = 'GBP'
      AND variant_id IN (SELECT id FROM variant WHERE code LIKE 'KAFTAN-%')`)
    const women = await addCategory(api, { en: `Women ${word}`, fr: `Femme ${word}` })
    const dresses = await addCategory(api, { en: 'Dresses' }, women)
    await addCategory(api, { en: 'Shirts' }, women)
    await putInto(api, dresses, 'Kaftan')
    // The 23 products and the kaftan fill one page in Tunisia and France. In France one more product begins a second page.
    await addProducts(api, `Garment-${word}`, 23)
    await putInto(api, women, 'Garment')
    await addProducts(api, `Coat-${word}`, 1, ['EUR'])
    await putInto(api, women, 'Coat')
    // The same 25 products in a collection, and in another one the kaftan alone. Nothing is in the third.
    const summer = await addCollection(api, { en: `Summer ${word}`, fr: `Été ${word}` })
    for (const name of ['Garment', 'Coat', 'Kaftan']) await putIntoCollection(api, summer, name)
    await putIntoCollection(api, await addCollection(api, { en: `Gifts ${word}` }), 'Kaftan')
    await addCollection(api, { en: `Party ${word}` })
    const pages = await list()

    assert.deepEqual(pages, {
      ...homes(shop.origin),
      // Everything here was first shown a moment ago: 24 products in the United Kingdom, one or two more in the others.
      ...everywhere('/new'),
      ...everywhere('/new/2', ['tn', 'fr']),
      ...everywhere(`/products/merino-crew-neck-${word}-navy`),
      ...everywhere(`/products/merino-crew-neck-${word}-sand`),
      ...everywhere(`/products/kaftan-قفطان-${word}-white`, ['tn', 'fr']),
      ...Object.assign({}, ...Array.from({ length: 23 }, (_, at) => everywhere(`/products/garment-${word}-${at + 1}`))),
      ...everywhere(`/products/coat-${word}-1`, ['fr']),
      ...everywhere(`/categories/women-${word}`),
      ...everywhere(`/categories/women-${word}/2`, ['fr']),
      ...everywhere(`/categories/women-${word}-dresses`, ['tn', 'fr']),
      ...everywhere(`/collections/summer-${word}`),
      ...everywhere(`/collections/summer-${word}/2`, ['fr']),
      ...everywhere(`/collections/gifts-${word}`, ['tn', 'fr']),
    })
    for (const address of Object.keys(pages)) {
      const { pathname } = new URL(address)
      if (pathname.includes('/new')) await shop.renew(pathname)
      assert.equal((await fetch(address)).status, 200, address)
    }
  })

  test('each address starts like the one that nginx was asked for', async () => {
    const pages = await list({ 'x-forwarded-host': 'shop.example', 'x-forwarded-proto': 'https' })
    const wanted = homes('https://shop.example')
    for (const address of Object.keys(wanted)) assert.deepEqual(pages[address], wanted[address], address)
    const named = Object.entries(pages).flatMap(([address, others]) => [address, ...Object.values(others)])
    assert.ok(named.every((address) => address.startsWith('https://shop.example/')))
  })

  test('there is none where no country is', async () => {
    for (const path of ['/ziwi/fr-FR/sitemap.xml', '/ziwi/none/sitemap.xml']) {
      assert.equal((await fetch(`${shop.origin}${path}`)).status, 404, path)
    }
  })

  test('without the API it is an error, not a list that says the shop is empty', async () => {
    await api.stop()
    assert.equal((await fetch(`${shop.origin}/ziwi/fr/fr/sitemap.xml`)).status, 500)
  })
})
