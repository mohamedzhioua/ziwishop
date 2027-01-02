import assert from 'node:assert/strict'
import { globSync, readdirSync, readFileSync } from 'node:fs'
import { request } from 'node:http'
import path from 'node:path'
import { after, before, test } from 'node:test'

import { routing } from '../src/i18n/routing.ts'
import { startAdmin } from './admin.mjs'
import { startShop } from './shop.mjs'

let shop
before(async () => {
  shop = await startShop()
})
after(() => shop?.stop())

/** Every country and language with the address of its home page: `ar-TN` and `/ziwi/tn/ar`. */
const homes = Object.entries(routing.localePrefix.prefixes).map(([locale, prefix]) => [locale, `/ziwi${prefix}`])

test('the home page answers with the shell and the hero photograph', async () => {
  const html = await (await fetch(`${shop.origin}/ziwi/gb/en`)).text()

  assert.match(html, /<a[^>]* href="\/ziwi\/gb\/en"[^>]*><svg[^>]* aria-label="ZIWI"/)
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
    //evil.example%D9%8 /%2F%2Fevil.example%D9%8 /ZIWI//evil.example /ZIWI/fr/fr//evil.example /ziwi%2F%2Fevil.example
    /ziwi//evil.example%D9%8`
  const asked = starts.trim().split(/\s+/)
  for (const start of [...asked, ...asked.map((start) => `/ziwi${start}`)]) {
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

  // The logo is one drawing, the same in every language.
  const logos = Object.values(pages).map((html) => html.match(/<svg[^>]* aria-label="ZIWI".*?<\/svg>/s)?.[0])
  assert.ok(logos[0], 'the drawn logo is missing')
  assert.equal(new Set(logos).size, 1)
  const drawn = readFileSync(new URL('../../../docs/design/logo/wordmark.svg', import.meta.url), 'utf8')
  const points = / d="([^"]+)"/
  assert.equal(logos[0].match(points)[1], drawn.match(points)[1], 'logo.tsx is not the wordmark of docs/design/logo')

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
  const folder = path.resolve(import.meta.dirname, '..', 'src', 'app', '[shop]', '[locale]')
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

test('every link keeps the shop, the country and the language of the page', () => {
  const src = path.resolve(import.meta.dirname, '..', 'src')
  const strangers = readdirSync(src, { recursive: true })
    .filter((file) => /\.tsx?$/.test(file) && file !== path.join('i18n', 'links.tsx'))
    .filter((file) =>
      /from 'next\/link'|(?:Link|redirect|usePathname|useRouter)\b.*from 'next\/navigation'/i.test(
        readFileSync(path.join(src, file), 'utf8'),
      ),
    )
  assert.deepEqual(strangers, [], 'take the link from src/i18n/navigation.ts')
  // An address that is written by hand has no shop in front. Only an address that `getPathname` made may stand in an `<a>`.
  const byHand = readdirSync(src, { recursive: true })
    .filter((file) => file.endsWith('.tsx'))
    .flatMap((file) => {
      const tags = readFileSync(path.join(src, file), 'utf8').match(/<a\b[^>]*?\shref=(?:\{\s*)?["'`]\/[^>]*/g) ?? []
      return tags.map((tag) => `${file}: ${tag}`)
    })
  assert.deepEqual(byHand, [], 'take `Link` or `getPathname` from src/i18n/navigation.ts')
})

/** Width and height as the file itself says them. */
const sizeOf = (png) => {
  assert.equal(png.toString('latin1', 1, 4), 'PNG')
  return `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`
}

const file = async (address) => {
  const response = await fetch(new URL(address.replaceAll('&amp;', '&'), shop.origin))
  assert.equal(response.status, 200, address)
  return { type: response.headers.get('content-type'), content: Buffer.from(await response.arrayBuffer()) }
}

test('every kind of page names the icons for browsers, search engines and phones, and each is there', async () => {
  // The page that asks for the country, a page of a country, and "not found" outside and inside a country.
  for (const page of ['/ziwi', '/ziwi/tn/ar', '/ziwi/nowhere', '/ziwi/gb/en/nowhere']) {
    const html = await (await fetch(shop.origin + page)).text()
    const links = [...html.matchAll(/<link[^>]*>/g)].map(([tag]) =>
      Object.fromEntries([...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, name, value]) => [name, value])),
    )
    const icons = links.filter(({ rel }) => rel === 'icon')
    assert.deepEqual(icons.map(({ type }) => type).sort(), ['image/png', 'image/svg+xml', 'image/x-icon'], page)

    const search = icons.find(({ type }) => type === 'image/png')
    assert.equal(sizeOf((await file(search.href)).content), '96x96') // Google asks for more than 48
    assert.match((await file(icons.find(({ type }) => type === 'image/svg+xml').href)).type, /^image\/svg\+xml/)

    const apple = links.find(({ rel }) => rel === 'apple-touch-icon')
    assert.ok(apple, `${page}: no icon for an iPhone`)
    const { content } = await file(apple.href)
    assert.equal(sizeOf(content), '180x180')
    assert.equal(content[25], 2, 'an iPhone paints what is transparent black, so the picture has no such layer')

    const manifest = links.find(({ rel }) => rel === 'manifest')
    assert.ok(manifest, `${page}: no manifest`)
    const { name, icons: phone } = JSON.parse((await file(manifest.href)).content)
    assert.equal(name, 'ZIWI')
    for (const icon of phone) assert.equal(sizeOf((await file(icon.src)).content), icon.sizes, icon.src)
    assert.deepEqual(
      phone.map(({ sizes, purpose }) => `${sizes} ${purpose}`),
      ['192x192 any', '512x512 any', '192x192 maskable', '512x512 maskable'],
    )
  }
})

test('/favicon.ico, which browsers ask for unasked, holds the three small sizes', async () => {
  const { content } = await file('/favicon.ico')
  const count = content.readUInt16LE(4)
  assert.deepEqual(
    Array.from({ length: count }, (_, i) => content[6 + 16 * i]),
    [16, 32, 48],
  )
})

test('every kind of page names the author, and a page of a country leads to the portfolio', async () => {
  for (const page of ['/ziwi', '/ziwi/tn/ar', '/ziwi/fr/fr', '/ziwi/gb/en', '/ziwi/nowhere', '/ziwi/gb/en/nowhere']) {
    const html = await (await fetch(shop.origin + page)).text()
    assert.match(html, /<meta name="author" content="Mohamed Zhioua"/, page)
    if (page === '/ziwi' || page === '/ziwi/nowhere') continue // these two have no foot
    assert.match(
      html,
      /<footer.*<a href="https:\/\/www\.mohamedzhioua\.com"[^>]*>Mohamed Zhioua<\/a>.*<\/footer>/s,
      page,
    )
  }
})

test('the admin has the same icon and names the author', async () => {
  const admin = await startAdmin()
  try {
    const html = await (await fetch(admin.origin)).text()
    assert.match(html, /<meta name="author" content="Mohamed Zhioua"/)
    for (const [address, ours] of [
      ['/favicon.ico', 'favicon.ico'],
      ['/icon.svg', 'icon.svg'],
    ]) {
      assert.ok(html.includes(`href="${address}"`), `the page does not name ${address}`)
      const response = await fetch(admin.origin + address)
      assert.equal(response.status, 200, address)
      const shop = readFileSync(new URL(`../src/app/${ours}`, import.meta.url))
      assert.ok(shop.equals(Buffer.from(await response.arrayBuffer())), `${address} is not the one of the shop`)
    }
  } finally {
    admin.stop()
  }
})
