// What `src/proxy.ts` does with the first word of an address, the shop. An API of this test stands behind it and counts what it is
// asked, so that it can be away, and can take its time.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { globSync } from 'node:fs'
import { createServer } from 'node:http'
import { setDefaultAutoSelectFamilyAttemptTimeout } from 'node:net'
import path from 'node:path'
import { after, before, beforeEach, describe, test } from 'node:test'
import { setTimeout as sleep } from 'node:timers/promises'

import { startShop } from './shop.mjs'

// `localhost` has two addresses. On a busy computer Node.js gives up the right one after a quarter of a second.
setDefaultAutoSelectFamilyAttemptTimeout(10_000)

const app = path.resolve(import.meta.dirname, '..')
const word = randomBytes(4).toString('hex')
/** A shop that is there from the beginning. Each test that needs one of which nobody has heard yet opens another. */
const first = `first-${word}`
const there = new Set([first])

/** Each question whether a shop is there. */
let asked = []
const askedFor = (own) => asked.filter((name) => name === own).length
let isAway = false
const api = createServer(({ url }, response) => {
  const [, shop, rest] = url.match(/^\/api\/shop\/([^/?]*)(.*)$/) ?? []
  if (rest === '') asked.push(shop)
  if (isAway) return response.destroy()
  const answer = {
    bar: null,
    menu: { hasNew: false, categories: [] },
    mainLanguage: 'en',
    inMainLanguage: [],
    address: shop,
  }
  response.writeHead(there.has(shop) ? 200 : 404, { 'content-type': 'application/json' }).end(JSON.stringify(answer))
})

let shop
const open = (address, options = {}) => fetch(shop.origin + address, { redirect: 'manual', ...options })
/** Where an address leads at the end. */
const end = async (address) => {
  const response = await fetch(shop.origin + address)
  return { status: response.status, at: new URL(response.url).pathname, html: await response.text() }
}
/** All files of pages that Next.js has kept with one of these words in their path. */
const keptWith = (...words) =>
  globSync('**/*', { cwd: path.join(app, '.next', 'server', 'app') }).filter((file) =>
    words.some((one) => file.includes(one)),
  )

/** "Not found" for an address of no shop: three languages, and nothing that leads to a shop or names one. */
function isNoShop({ status, html }, address) {
  assert.equal(status, 404, address)
  const body = html.match(/<body.*?<\/body>/s)[0].replaceAll(/<script.*?<\/script>/gs, '')
  for (const title of ['لم نجد هذه الصفحة', 'Cette page est introuvable', 'We cannot find this page'])
    assert.ok(body.includes(title), `${address}: ${title}`)
  assert.doesNotMatch(body, /<a\b|<svg|<img|ZIWI/i, address)
  assert.match(html, /<title>404<\/title>/, address)
}

describe('the shop in the address', () => {
  before(async () => {
    api.listen(0, '127.0.0.1')
    await once(api, 'listening')
    shop = await startShop({ API_URL: `http://127.0.0.1:${api.address().port}`, FIRST_SHOP: first })
  })
  after(() => {
    shop?.stop()
    api.closeAllConnections()
    api.close()
  })
  beforeEach(() => {
    asked = []
    isAway = false
  })

  test('"/" leads to the first shop for now, with what stands behind it', async () => {
    const response = await open('/?from=letter')
    assert.deepEqual([response.status, response.headers.get('location')], [307, `/${first}?from=letter`])
    assert.equal((await open(`/${first}`)).status, 200)
  })

  test('a shop that is there is asked for once a minute, also by many visits at once', async () => {
    const own = `many-${word}`
    there.add(own)
    const all = await Promise.all(Array.from({ length: 20 }, () => open(`/${own}`)))
    assert.deepEqual([...new Set(all.map(({ status }) => status))], [200])
    for (const address of ['', '/tn/ar', '/gb/en/bag', '/none']) await open(`/${own}${address}`)
    assert.equal(askedFor(own), 1)
  })

  test('a shop that is not there is asked for again each time, so a new one opens at once', async () => {
    const own = `later-${word}`
    isNoShop(await end(`/${own}/tn/ar`), own)
    isNoShop(await end(`/${own}`), own)
    assert.equal(askedFor(own), 2)
    there.add(own)
    assert.equal((await open(`/${own}`)).status, 200)
  })

  test('an address of no shop is "not found" in three languages, names no shop and leads to none', async () => {
    for (const address of [
      '/nobody',
      '/nobody/tn/ar',
      '/nobody/tn/ar/products/x',
      '/nobody/sitemap.xml',
      '/tn/ar',
      '/fr/fr/bag',
      '/none.txt',
    ])
      isNoShop(await end(address), address)
    // No such word can be a shop, so nobody is asked.
    asked = []
    for (const address of [
      '/a_b',
      '/_next',
      '/start.here/tn/ar',
      `/${'x'.repeat(31)}`,
      '/%D9%85',
      '/a%20b',
      '/%2F%2Fevil.example',
      '/%D9%8',
    ])
      isNoShop(await end(address), address)
    assert.deepEqual(asked, [])
    // What `proxy.ts` hands over comes from the address alone. A visitor cannot say it instead.
    const headers = { 'x-shop': first, 'x-next-intl-locale': 'en-GB' }
    for (const address of ['/nobody', '/none.txt', '/a_b/tn/ar']) {
      const response = await open(address, { headers })
      isNoShop({ status: response.status, html: await response.text() }, address)
    }
  })

  test('an address of a shop without a country names its countries, and a page inside Next.js has no address', async () => {
    for (const address of [
      'none',
      'start',
      'start/x',
      'en',
      'ar-TN',
      'ar-TN/bag',
      'tnx/ar',
      'icon.svg',
      'sitemap.xml/x',
    ]) {
      const { status, html } = await end(`/${first}/${address}`)
      assert.equal(status, 404, address)
      assert.equal(html.match(new RegExp(`<a [^>]*href="/${first}/(tn|fr|gb)/(ar|fr|en)"`, 'g'))?.length, 9, address)
    }
  })

  test('capitals lead to small letters, with all that stands behind', async () => {
    const loud = first.toUpperCase()
    for (const [address, expected] of [
      [`/${loud}`, `/${first}`],
      [`/${loud}?from=letter`, `/${first}?from=letter`],
      [`/${loud}/sitemap.xml`, `/${first}/sitemap.xml`],
      [`/${loud}/TN/AR/bag`, `/${first}/tn/ar/bag`],
      [`/${loud}/tn`, `/${first}/tn/ar`],
      [`/${first}/tn/FR/products/Xy?size=M`, `/${first}/tn/fr/products/Xy?size=M`],
    ]) {
      const response = await open(address)
      assert.deepEqual([response.status, response.headers.get('location')], [307, expected], address)
    }
    isNoShop(await end('/NOBODY/TN/ar'), 'capitals of no shop')
  })

  test('the country that somebody chose belongs to one shop', async () => {
    const other = `other-${word}`
    there.add(other)
    const choose = (at) =>
      open(`/${at}?country=ar-TN`, { method: 'POST', headers: { 'sec-fetch-site': 'same-origin' } })
    const answer = await choose(first)
    assert.equal(answer.status, 204)
    assert.equal(
      answer.headers.get('set-cookie').replace(/ Expires=[^;]*;/, ''),
      `country=ar-TN; Path=/${first}; Max-Age=31536000; HttpOnly; SameSite=lax`,
    )
    const chosen = { headers: { cookie: 'country=ar-TN' } }
    assert.equal((await open(`/${first}`, chosen)).headers.get('location'), `/${first}/tn/ar`)
    assert.equal((await choose('nobody')).status, 404)
  })

  test('with the API away a visit goes through: a kept page is shown, and nothing is kept for a made-up name', async () => {
    const own = `away-${word}`
    there.add(own)
    assert.equal((await open(`/${own}/gb/en`)).status, 200)
    isAway = true
    const kept = await open(`/${own}/gb/en`)
    assert.deepEqual([kept.status, kept.headers.get('x-nextjs-cache')], [200, 'HIT'])

    for (const made of [`ghost-a-${word}`, `ghost-b-${word}`]) {
      assert.equal((await open(`/${made}`)).status, 200)
      assert.equal((await open(`/${made}/gb/en`)).status, 500)
    }
    await sleep(500)
    assert.deepEqual(keptWith('ghost-'), [])
    isAway = false
    isNoShop(await end(`/ghost-a-${word}`), 'a made-up name, once the API is back')
  })

  test('made-up names of files and of parts of Next.js make no page that is kept', async () => {
    const names = Array.from({ length: 20 }, (_, at) => `made-${word}-${at}`)
    const places = (name) => [
      `/icons/${name}.png`,
      `/icons/phone/${name}.png`,
      `/icons/ar-TN/${name}.png`,
      `/sample/${name}.jpg`,
      `/sample/hero/${name}.webp`,
      `/sample/ar-TN/products/${name}`,
      `/icons/tn/ar/products/${name}.png`,
      `/_next/ar-TN/products/${name}`,
      `/_next/static/${name}.js`,
      `/api/ar-TN/products/${name}`,
      `/${name}.png`,
    ]
    for (const name of names) {
      for (const address of places(name)) assert.equal((await open(address)).status, 404, address)
    }
    await sleep(500) // a page is written after its answer
    assert.deepEqual(
      keptWith(word).filter((file) => file.includes('made-')),
      [],
    )
  })

  test('every picture in `public/` that a page can name is there', async () => {
    const files = globSync('*/*/*', { cwd: path.join(app, 'public') }).map((file) => file.replaceAll(path.sep, '/'))
    assert.ok(files.length > 4)
    for (const file of files) assert.equal((await open(`/${file}`)).status, 200, file)
  })
})

test('without `FIRST_SHOP` "/" is "not found", and the log says why', async () => {
  const without = await startShop({ FIRST_SHOP: '' })
  try {
    const response = await fetch(without.origin)
    isNoShop({ status: response.status, html: await response.text() }, '/')
    assert.equal(without.log().match(/FIRST_SHOP is not set.*/g)?.length, 1, without.log())
    assert.equal((await fetch(`${without.origin}/ziwi`)).status, 200)
  } finally {
    without.stop()
  }
})

test('a shop front whose `FIRST_SHOP` cannot be a shop does not start', async () => {
  await assert.rejects(startShop({ FIRST_SHOP: '//evil.example' }), /FIRST_SHOP: must be the address of a shop/)
})
