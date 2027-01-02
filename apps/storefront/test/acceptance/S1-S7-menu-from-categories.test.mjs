// S1 and S7: the menu by person, then type, with New, and the smaller groups on a list page, from the categories of staff.
// The built API answers on a database of its own, and the built shop shows it.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { createServer, request } from 'node:http'
import { after, before, beforeEach, describe, test } from 'node:test'

import { startApi } from '../../../api/test/support/running-api.mjs'
import { addCategory, addProducts, putInto } from '../catalogue.mjs'
import { startShop } from '../shop.mjs'

// A kept page outlives a restart of the shop. A new word in each run gives addresses that nobody has asked for.
const word = randomBytes(4).toString('hex')
const women = `/categories/women-${word}`
// An address can hold Arabic letters. A link writes them as a browser does.
const men = encodeURI(`/categories/men-رجال-${word}`)

const api = await startApi()

describe('the menu', { skip: api === null && 'no database answers' }, () => {
  let shop
  let door
  /** What the shop has asked the API since the test began. */
  let asked = []
  /** Whether the API answers nothing at all, with the status 200. */
  let saysNothing = false
  before(async () => {
    door = await openDoor()
    shop = await startShop({ API_URL: door.origin })
    const top = await addCategory(api, { en: `Women ${word}`, fr: `Femme ${word}`, ar: `نساء ${word}` })
    const dresses = await addCategory(api, { en: 'Dresses', fr: 'Robes', ar: 'فساتين' }, top)
    const summer = await addCategory(api, { en: 'Summer', fr: 'Été', ar: 'صيف' }, dresses)
    const shirts = await addCategory(api, { en: 'Shirts', fr: 'Chemises' }, top)
    await addCategory(api, { en: 'Skirts', fr: 'Jupes' }, top)
    const other = await addCategory(api, { en: `Men رجال ${word}`, fr: `Homme ${word}`, ar: `رجال ${word}` })
    await addCategory(api, { en: `Children ${word}` })

    // The dress is in the smallest group only. No country but France sells the shirt, and the shirt alone is new.
    await addProducts(api, `Dress-${word}`, 1)
    await putInto(api, summer, 'Dress')
    await addProducts(api, `Belt-${word}`, 1)
    await putInto(api, other, 'Belt')
    await api.run(`UPDATE product SET first_shown_at = now() - interval '31 days'`)
    await addProducts(api, `Shirt-${word}`, 1, ['EUR'])
    await putInto(api, shirts, 'Shirt')
  })
  beforeEach(() => {
    asked = []
  })
  after(async () => {
    shop?.stop()
    door?.close()
    await api.close()
  })

  /** The API as the shop reaches it: every question goes through here and is written down. */
  async function openDoor() {
    const server = createServer(({ url }, answer) => {
      asked.push(url.split('?')[0])
      if (saysNothing) return answer.end()
      request(`${api.origin}${url}`, (response) => {
        answer.writeHead(response.statusCode, response.headers)
        response.pipe(answer)
      })
        .on('error', () => answer.destroy())
        .end()
    })
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    return { origin: `http://127.0.0.1:${server.address().port}`, close: () => server.close() }
  }

  async function open(path) {
    const response = await fetch(`${shop.origin}${path}`)
    const html = await response.text()
    const menu = html.match(/<header\b.*?<\/header>/s)?.[0].match(/<nav\b.*<\/nav>/s)?.[0]
    return { status: response.status, html, menu, main: html.match(/<main\b.*<\/main>/s)?.[0] ?? '' }
  }
  /** The home pages and New have the same address in each run, so such a page is made anew first. */
  const openNew = async (path) => {
    await shop.renew(path)
    return open(path)
  }

  test('the menu shows person, then type, and New; a list page links to its smaller groups', async () => {
    for (const { home, name, entries, groups } of [
      {
        home: '/ziwi/fr/fr',
        name: 'Menu principal',
        entries: [
          ['Nouveautés', '/new'],
          [`Femme ${word}`],
          [`Tout voir – Femme ${word}`, women],
          ['Robes', `${women}-dresses`],
          ['Chemises', `${women}-shirts`],
          [`Homme ${word}`, men],
        ],
        groups: [
          ['Robes', `${women}-dresses`],
          ['Chemises', `${women}-shirts`],
        ],
      },
      {
        // Nothing here is new, and nobody sells the shirt.
        home: '/ziwi/tn/ar',
        name: 'القائمة الرئيسية',
        entries: [
          [`نساء ${word}`],
          [`عرض الكل – نساء ${word}`, women],
          ['فساتين', `${women}-dresses`],
          [`رجال ${word}`, men],
        ],
        groups: [['فساتين', `${women}-dresses`]],
      },
      {
        home: '/ziwi/gb/en',
        name: 'Main menu',
        entries: [
          [`Women ${word}`],
          [`See all – Women ${word}`, women],
          ['Dresses', `${women}-dresses`],
          [`Men رجال ${word}`, men],
        ],
        groups: [['Dresses', `${women}-dresses`]],
      },
    ]) {
      const at = (list) => list.map(([words, path]) => (path ? [words, `${home}${path}`] : [words]))
      const { status, menu } = await openNew(home)

      assert.equal(status, 200)
      assert.ok(menu, `${home}: no menu`)
      assert.ok(menu.startsWith(`<nav aria-label="${name}"`), menu)
      assert.deepEqual(entriesOf(menu), at(entries), home)
      for (const [, href] of at(entries)) if (href) assert.equal((await open(href)).status, 200, href)

      const list = await open(`${home}${women}`)
      assert.deepEqual(entriesOf(list.main).slice(0, groups.length), at(groups))
      const smaller = await open(`${home}${women}-dresses`)
      assert.ok(smaller.main.includes(` href="${home}${women}-dresses-summer"`), home)
    }
    // A name that came in the main language says so.
    assert.match((await openNew('/ziwi/fr/ar')).menu, /<span lang="en" dir="ltr">Shirts<\/span>/)
  })

  test('it stands on every page of a country and marks the one that is open, and "/" has none', async () => {
    const marked = ({ menu }) => (menu.match(/<a\b[^>]*>/g) ?? []).filter((tag) => tag.includes(' aria-current="page"'))
    for (const path of [`${women}-dresses`, men, `${women}-shirts`]) {
      const tags = marked(await open(`/ziwi/fr/en${path}`))
      assert.equal(tags.length, 1, path)
      assert.ok(tags[0].includes(` href="/ziwi/fr/en${path}"`), path)
    }
    const [toNew, ...others] = marked(await openNew('/ziwi/fr/en/new'))
    assert.ok(toNew.includes(' href="/ziwi/fr/en/new"'))
    assert.deepEqual(others, [])

    for (const path of [`/products/dress-${word}-1`, `${women}-dresses-summer`, '/none']) {
      const page = await open(`/ziwi/fr/en${path}`)
      assert.ok(page.menu, path)
      assert.deepEqual(marked(page), [], path)
    }
    for (const path of ['/ziwi', '/ziwi/none'])
      assert.doesNotMatch((await open(path)).html, /<details|\/categories\//, path)
  })

  test('the frame and the page ask the API one question each, and no question twice', async () => {
    await shop.renew('/ziwi/fr/en')
    assert.deepEqual(asked, ['/api/shop/ziwi/frame'])

    asked = []
    await open(`/ziwi/tn/fr${women}`)
    assert.deepEqual(asked.toSorted(), [`/api/shop/ziwi${women}`, '/api/shop/ziwi/frame'])
    // Kept: the next visitor asks nothing.
    asked = []
    await open(`/ziwi/tn/fr${women}`)
    assert.deepEqual(asked, [])
  })

  test('without the API the home page and "not found" open; a home page that has its menu keeps it', async () => {
    saysNothing = true
    const nothing = await open('/ziwi/gb/fr/none')
    saysNothing = false
    assert.deepEqual([nothing.status, nothing.menu], [404, undefined])
    // The log says why.
    assert.match(shop.log(), /made without its menu and its bar.*The API gave no frame\./s)

    await api.stop()
    const missing = await open('/ziwi/gb/fr/none')
    assert.deepEqual([missing.status, missing.menu], [404, undefined])
    assert.equal((await open('/ziwi/gb/fr')).status, 200)
    assert.equal((await open('/ziwi')).status, 200)

    await api.start()
    assert.ok((await openNew('/ziwi/gb/fr')).menu.includes(`Femme ${word}`))

    await api.stop()
    // The minute of the home page is over. It cannot be made anew, so the one with its menu stays.
    await assert.rejects(shop.renew('/ziwi/gb/fr'))
    const kept = await open('/ziwi/gb/fr')
    assert.equal(kept.status, 200)
    assert.ok(kept.menu?.includes(`Femme ${word}`), 'the home page has lost its menu')
    // A page that was never made says that it does not open now.
    assert.equal((await open(`/ziwi/gb/fr${men}`)).status, 500)

    await api.start()
    await api.run(`UPDATE category_text SET name = 'Dames ${word}' WHERE name = 'Femme ${word}'`)
    assert.ok((await openNew('/ziwi/gb/fr')).menu.includes(`Dames ${word}`))
  })
})

/** The entries of a list of links in their order: what each says, and where it leads. One that only opens leads nowhere. */
function entriesOf(html) {
  return [...html.matchAll(/<(a|summary)\b([^>]*)>(.*?)<\/\1>/gs)].map(([, , tag, inside]) => {
    const words = inside
      .replaceAll(/<!--.*?-->|<[^>]*>/g, '')
      .replaceAll(/\s+/g, ' ')
      .trim()
    const href = tag.match(/ href="([^"]*)"/)?.[1]
    return href ? [words, href] : [words]
  })
}
