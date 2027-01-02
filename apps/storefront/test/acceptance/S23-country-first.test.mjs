// S23: the country comes first. "/" asks for it, every address begins with it, and the prices are in its currency. The click
// itself is seen in a real browser, in `../step-2.test.mjs`. Here stands what it sends.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { after, before, describe, test } from 'node:test'

import { startApi } from '../../../api/test/support/running-api.mjs'
import { startShop } from '../shop.mjs'

// In the order of the page: a country begins with its own language.
const PLACES = [
  { locale: 'ar-TN', home: '/ziwi/tn/ar', name: 'تونس · العربية', price: '177,000 د.ت.' },
  { locale: 'fr-TN', home: '/ziwi/tn/fr', name: 'Tunisie · Français', price: '177,000 DT' },
  { locale: 'en-TN', home: '/ziwi/tn/en', name: 'Tunisia · English', price: 'TND 177.000' },
  { locale: 'fr-FR', home: '/ziwi/fr/fr', name: 'France · Français', price: '59,00 €' },
  { locale: 'ar-FR', home: '/ziwi/fr/ar', name: 'فرنسا · العربية', price: '59.00 €' },
  { locale: 'en-FR', home: '/ziwi/fr/en', name: 'France · English', price: '€59.00' },
  { locale: 'en-GB', home: '/ziwi/gb/en', name: 'United Kingdom · English', price: '£49.00' },
  { locale: 'ar-GB', home: '/ziwi/gb/ar', name: 'المملكة المتحدة · العربية', price: '49.00 UK£' },
  { locale: 'fr-GB', home: '/ziwi/gb/fr', name: 'Royaume-Uni · Français', price: '49,00 £' },
]
const nineLinks = PLACES.map(({ locale, home, name }) => {
  const lang = locale.slice(0, 2)
  return { href: home, lang, dir: lang === 'ar' ? 'rtl' : 'ltr', name }
})

/** Each link that names its language: where it leads, how it is read, and what it says. */
const linksOf = (html) =>
  [...html.matchAll(/<a ([^>]*)>([^<]*)<\/a>/g)]
    .map(([, tag, name]) => {
      const [href, lang, dir] = ['href', 'lang', 'dir'].map(
        (each) => tag.match(new RegExp(`\\b${each}="([^"]*)"`))?.[1],
      )
      return { href, lang, dir, name }
    })
    .filter(({ lang }) => lang)

/** The words of each `<h1>`, with the language that each part names. */
const titlesOf = (html) =>
  [...html.matchAll(/<h1[^>]*>(.*?)<\/h1>/gs)].map(([, title]) =>
    [...title.matchAll(/ lang="(\w+)"[^>]*>([^<]*)</g)].map(([, lang, text]) => `${lang}: ${text}`),
  )

const api = await startApi()

describe('the buyer chooses the country first, each country shows prices in its currency, and a choice is kept while a link changes nothing', () => {
  let shop
  const open = (address, headers) => fetch(`${shop.origin}${address}`, { headers, redirect: 'manual' })

  describe('without the API', () => {
    before(async () => {
      shop = await startShop({ API_URL: 'http://127.0.0.1:1' }) // nothing answers there
    })
    after(() => shop?.stop())

    test('"/" asks for country and language in three languages, and guesses nothing from the browser', async () => {
      const pages = []
      for (const asked of ['ar-TN,ar;q=0.9', 'fr-FR,fr;q=0.9', 'en-GB,en;q=0.9', '']) {
        const response = await open('/ziwi', { 'accept-language': asked })
        assert.equal(response.status, 200, `a browser that asks for "${asked}"`)
        assert.equal(response.headers.get('set-cookie'), null)
        pages.push(await response.text())
      }

      assert.equal(new Set(pages).size, 1, 'the page is not the same for every browser')
      assert.deepEqual(titlesOf(pages[0]), [
        ['ar: اختر بلدك ولغتك', 'fr: Choisissez votre pays et votre langue', 'en: Choose your country and language'],
      ])
      assert.deepEqual(linksOf(pages[0]), nineLinks)
    })

    const send = (choice, headers) =>
      fetch(`${shop.origin}/ziwi?country=${choice}`, {
        method: 'POST',
        headers: { 'sec-fetch-site': 'same-origin', ...headers },
      })

    test('a click on a country is kept for a year, and from then on "/" leads there', async () => {
      for (const { locale, home } of PLACES) {
        const cookie = (await send(locale)).headers.get('set-cookie').replace(/ Expires=[^;]*;/, '')
        assert.equal(cookie, `country=${locale}; Path=/ziwi; Max-Age=31536000; HttpOnly; SameSite=lax`)

        const response = await open('/ziwi', { cookie: cookie.split(';')[0] })
        assert.deepEqual([response.status, response.headers.get('location')], [307, home], locale)
      }
      const behindNginx = await send('ar-TN', { 'x-forwarded-proto': 'https' })
      assert.match(behindNginx.headers.get('set-cookie'), /; Secure;/)
    })

    test('nothing but such a click sets the cookie: no visit, no other site, and no country that we do not have', async () => {
      const others = {
        visit: await open('/ziwi?country=ar-TN'),
        'other site': await send('ar-TN', { 'sec-fetch-site': 'cross-site' }),
        'no country': await send('ar-DE'),
        nothing: await send(''),
      }
      for (const [name, { headers }] of Object.entries(others)) assert.equal(headers.get('set-cookie'), null, name)
      assert.deepEqual(
        Object.values(others).map(({ status }) => status),
        [200, 400, 400, 400],
      )
    })

    test('a cookie that no click of ours wrote shows the page that asks', async () => {
      const page = await (await open('/ziwi')).text()
      const strange = ['', 'ar', 'TN', 'AR-tn', 'ar-DE', 'de-GB', 'tn/ar', 'ar-TN%00', '%E0%A4%A', '%2F%2Fevil.example']
      for (const value of [...strange, '__proto__']) {
        const response = await open('/ziwi', { cookie: `country=${value}` })
        assert.equal(response.status, 200, `country=${value}`)
        assert.equal(await response.text(), page)
      }
    })

    test('an address with a country and none of its languages leads to the country’s own one', async () => {
      for (const [asked, expected] of [
        ['/ziwi/tn', '/ziwi/tn/ar'],
        ['/ziwi/fr', '/ziwi/fr/fr'],
        ['/ziwi/gb', '/ziwi/gb/en'],
        ['/ziwi/tn/products/x', '/ziwi/tn/ar/products/x'],
        ['/ziwi/fr/products/x?from=mail', '/ziwi/fr/fr/products/x?from=mail'],
        ['/ziwi/gb/de', '/ziwi/gb/en/de'],
        // Capitals and a slash at the end are put right too.
        ['/ziwi/FR/fr', '/ziwi/fr/fr'],
        ['/ziwi/fr/fr/', '/ziwi/fr/fr'],
      ]) {
        const response = await open(asked)
        assert.ok([307, 308].includes(response.status), `${asked}: ${response.status}`)
        assert.equal(response.headers.get('location'), expected, asked)
      }
    })

    test('an address without a country answers 404, and its page names the countries', async () => {
      const navy = 'products/merino-crew-neck-navy'
      // The last two are the names of the pages inside Next.js. From outside they are no second address of a page.
      for (const address of [
        'en',
        'ar',
        `en/${navy}`,
        'none',
        'none.txt',
        'tnx/ar',
        '%D9%8',
        'none.txt%D9%8',
        'fr-TN',
        `fr-TN/${navy}`,
      ]) {
        const response = await fetch(`${shop.origin}/ziwi/${address}`)
        const html = await response.text()

        assert.equal(response.status, 404, address)
        assert.deepEqual(titlesOf(html), [
          ['ar: لم نجد هذه الصفحة', 'fr: Cette page est introuvable', 'en: We cannot find this page'],
        ])
        assert.deepEqual(linksOf(html), nineLinks, address)
        // The links have a title of their own, for the eye and for a screen reader.
        const [, title = ''] = /<p id="choose"[^>]*>(.*?)<\/p>/s.exec(html) ?? []
        for (const words of [
          'اختر بلدك ولغتك',
          'Choisissez votre pays et votre langue',
          'Choose your country and language',
        ]) {
          assert.ok(title.includes(words), `${address}: ${words}`)
        }
        assert.match(html, /<nav aria-labelledby="choose"/)
      }
    })
  })

  describe('with the API', { skip: api === null && 'no database answers' }, () => {
    // A kept page outlives a restart of the shop. A new word in each run gives addresses that nobody has asked for.
    const word = randomBytes(4).toString('hex')
    const navy = `/products/merino-crew-neck-${word}-navy`
    before(async () => {
      shop = await startShop({ API_URL: api.origin })
      await api.fill('first', word)
    })
    after(async () => {
      shop?.stop()
      await api.close()
    })

    test('each country shows the prices in its currency, written as people write it there', async () => {
      for (const { home, price } of PLACES) {
        const response = await open(`${home}${navy}`)
        assert.equal(response.status, 200, home)
        assert.ok(wordsOf(await response.text()).includes(` S ${price} M ${price} `), `${home}: no ${price}`)
      }
    })

    test('a link opens as it was sent for someone who chose another country, and their choice stays', async () => {
      const chosen = { cookie: 'country=ar-TN' }
      const link = `/ziwi/gb/en${navy}`
      await open(link)
      const kept = await open(link)
      const forThem = await open(link, chosen)

      assert.equal(forThem.headers.get('x-nextjs-cache'), 'HIT')
      assert.equal(await forThem.text(), await kept.text())
      assert.equal(forThem.headers.get('set-cookie'), null)
      assert.equal((await open('/ziwi', chosen)).headers.get('location'), '/ziwi/tn/ar')
    })

    test('a product without a price in pounds is not in the shop of the United Kingdom, and the others still show it', async () => {
      await api.fill('second', word)
      await api.run(`DELETE FROM price WHERE currency = 'GBP'
        AND variant_id IN (SELECT id FROM variant WHERE code LIKE 'KAFTAN-%')`)
      const white = `/products/${encodeURIComponent(`kaftan-قفطان-${word}-white`)}`

      const statuses = []
      for (const { home } of PLACES) statuses.push(`${home} ${(await open(`${home}${white}`)).status}`)
      assert.deepEqual(
        statuses,
        PLACES.map(({ home }) => `${home} ${home.startsWith('/ziwi/gb/') ? 404 : 200}`),
      )
    })
  })
})

/** What a reader sees of a page, in one line. The invisible signs for the direction and the kinds of space are evened out. */
function wordsOf(html) {
  return html
    .replaceAll(/<(script|style)[\s\S]*?<\/\1>/g, ' ')
    .replaceAll(/<!--.*?-->/g, '')
    .replaceAll(/<[^>]*>/g, ' ')
    .replaceAll(/[\u200e\u200f]/g, '')
    .replaceAll(/\s+/g, ' ')
}
