import assert from 'node:assert/strict'
import { globSync, readdirSync, readFileSync } from 'node:fs'
import { request } from 'node:http'
import path from 'node:path'
import { after, before, test } from 'node:test'

import { routing } from '../src/i18n/routing.ts'
import { startShop } from './shop.mjs'

let shop
before(async () => {
  shop = await startShop()
})
after(() => shop?.stop())

/** Every country and language with the address of its home page: `ar-TN` and `/tn/ar`. */
const homes = Object.entries(routing.localePrefix.prefixes)

test('the home page answers with the shell and the hero photograph', async () => {
  const html = await (await fetch(`${shop.origin}/gb/en`)).text()

  assert.match(html, /<a[^>]* href="\/gb\/en"[^>]*>ZIWI<\/a>/)
  assert.match(html, /<a[^>]* href="#content"[^>]*>Skip to content<\/a>/)
  assert.match(html, /<main[^>]* id="content"/)

  const hero = html.match(/<img[^>]*>/g)?.find((tag) => tag.includes('alt="A woman in a long grey wool coat'))
  assert.ok(hero, 'the hero photograph with its alt text is missing')

  const source = hero.match(/ src="([^"]+)"/)[1].replaceAll('&amp;', '&')
  const photo = await fetch(new URL(source, shop.origin))
  assert.equal(photo.status, 200)
  assert.match(photo.headers.get('content-type'), /^image\//)
})

test('the page that says "not found" has a link home, in each country and language', async () => {
  for (const [locale, home] of homes) {
    const texts = readFileSync(new URL(`../messages/${locale.slice(0, 2)}.json`, import.meta.url), 'utf8')
    const html = await (await fetch(`${shop.origin}${home}/no-such-page`)).text()
    const links = html.match(/<a[^>]*>[^<]*<\/a>/g) ?? []
    const link = links.find((tag) => tag.includes(`>${JSON.parse(texts).NotFound.home}<`))
    assert.ok(link?.includes(` href="${home}"`), `${locale}: no link home`)
  }
})

test('no address leads out of the shop, and none goes round in a circle', async () => {
  // `fetch` evens out a backslash and two slashes before it asks. This asks for exactly the path that is given.
  const ask = (address) =>
    new Promise((resolve, reject) => {
      const { hostname, port } = new URL(shop.origin)
      request({ hostname, port, path: address }, (response) => resolve(response.resume()))
        .on('error', reject)
        .end()
    })
  const starts = String.raw`
    //evil.example //evil.example/tn /\evil.example /%5Cevil.example /%2F%2Fevil.example /fr-TN//evil.example
    /tn//evil.example /tn/\evil.example /tn/%5Cevil.example /tn/%2F%2Fevil.example /tn/@evil.example
    /TN//evil.example /fr/fr//evil.example /fr/../evil /tn/%00
    //evil.example%D9%8 /%2F%2Fevil.example%D9%8`
  for (const start of starts.trim().split(/\s+/)) {
    let address = start
    for (let steps = 0; address; steps += 1) {
      const { statusCode, headers } = await ask(address)
      if (!headers.location) assert.equal(statusCode, 404, start)
      const next = headers.location && new URL(headers.location, shop.origin)
      if (next) assert.equal(next.origin, shop.origin, `${start} leads to ${headers.location}`)
      assert.ok(steps < 5, `${start} goes round in a circle`)
      address = next && `${next.pathname}${next.search}`
    }
  }
})

test('only Arabic pages have the two Arabic typefaces, in front of the Latin ones, and on "/" only the Arabic words', async () => {
  const pages = { '/': await (await fetch(shop.origin)).text() }
  for (const [locale, home] of homes) pages[locale] = await (await fetch(`${shop.origin}${home}`)).text()
  const sheets = [...new Set(pages['ar-TN'].match(/[^"]+\.css(?=")/g))]
  const css = (await Promise.all(sheets.map(async (at) => (await fetch(new URL(at, shop.origin))).text()))).join('\n')

  // Next gives each typeface a class of its own, and only an element that carries it can use the typeface.
  const carriers = ['amiri', 'plex-arabic'].map(
    (name) =>
      css.match(new RegExp(`\\.([\\w-]+)\\s*\\{\\s*--font-${name}:`))?.[1] ?? assert.fail(`no class sets ${name}`),
  )
  const faces = css.match(/@font-face\s*\{[^}]*\}/g).filter((face) => /Amiri|IBM Plex Sans Arabic/.test(face))
  const files = faces.flatMap((face) => face.match(/[\w.~-]+\.woff2/g) ?? [])
  assert.ok(files.length > 0, 'the style sheet has no file of the two typefaces')

  // The logo looks the same in every language.
  assert.match(css, /\.font-logo\s*\{\s*font-family:\s*var\(--font-libre-caslon\)/)
  assert.match(pages['ar-TN'], /<a[^>]* class="[^"]*font-logo[^"]*"[^>]*>ZIWI</)

  for (const [locale, html] of Object.entries(pages)) {
    const tag = html.match(/<html[^>]*>/)[0]
    if (locale.startsWith('ar')) {
      for (const carrier of carriers) assert.ok(tag.includes(carrier), `${locale}: no ${carrier}`)
      continue
    }
    // On "/" the Arabic words carry them, and no other part of the page does. Its scripts say the same words once more.
    const others = locale === '/' ? html.replaceAll(/<script.*?<\/script>|<\w+ [^>]*lang="ar"[^>]*>/gs, '') : html
    const carried = carriers.filter((name) => others.includes(name))
    assert.deepEqual(carried, [], `${locale}: an Arabic typeface where no Arabic stands`)
    const early = files.filter((name) => html.includes(name))
    assert.deepEqual(early, [], `${locale}: asks for a file before a word needs it`)
  }
  const arabic = pages['/'].match(/<h1.*?<\/h1>/s)[0].match(/<\w+ [^>]*lang="ar"[^>]*>/)[0]
  for (const carrier of carriers) assert.ok(arabic.includes(carrier), `/: the Arabic title has no ${carrier}`)
  assert.match(css, /font-family:\s*var\(--font-amiri,\s*var\(--font-libre-caslon\)\),\s*var\(--font-libre-caslon\)/)
  assert.match(
    css,
    /font-family:\s*var\(--font-plex-arabic,\s*var\(--font-instrument-sans\)\),\s*var\(--font-instrument-sans\)/,
  )
})

test('the list of addresses names each page, and no page that is gone', () => {
  const folder = path.resolve(import.meta.dirname, '..', 'src', 'app', '[locale]')
  const pages = globSync('**/page.tsx', { cwd: folder }).map((file) => {
    const parts = file.split(path.sep).slice(0, -1)
    return `/${parts.filter((part) => !part.startsWith('(')).join('/')}`
  })
  assert.deepEqual(Object.keys(routing.pathnames).sort(), pages.sort(), 'change the list in src/i18n/routing.ts')
})

test('no layout closes the addresses under it', () => {
  const folder = path.resolve(import.meta.dirname, '..', 'src', 'app')
  const closed = globSync('**/layout.tsx', { cwd: folder }).filter((file) =>
    /\bdynamicParams\b/.test(readFileSync(path.join(folder, file), 'utf8')),
  )
  assert.deepEqual(closed, [], 'a page added after the build would answer 404: set dynamicParams in the page it is for')
})

test('every link keeps the reader’s language', () => {
  const src = path.resolve(import.meta.dirname, '..', 'src')
  const strangers = readdirSync(src, { recursive: true })
    .filter((file) => /\.tsx?$/.test(file) && path.basename(file) !== 'navigation.ts')
    .filter((file) =>
      /from 'next\/link'|(?:Link|redirect|usePathname|useRouter)\b.*from 'next\/navigation'/i.test(
        readFileSync(path.join(src, file), 'utf8'),
      ),
    )
  assert.deepEqual(strangers, [], 'take the link from src/i18n/navigation.ts')
})
