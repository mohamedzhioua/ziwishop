import assert from 'node:assert/strict'
import { globSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { after, before, test } from 'node:test'

import { routing } from '../src/i18n/routing.ts'
import { startShop } from './shop.mjs'

let shop
before(async () => {
  shop = await startShop()
})
after(() => shop?.stop())

test('the home page answers with the shell and the hero photograph', async () => {
  const html = await (await fetch(`${shop.origin}/en`)).text()

  assert.match(html, /<a[^>]* href="\/en"[^>]*>ZIWI<\/a>/)
  assert.match(html, /<a[^>]* href="#content"[^>]*>Skip to content<\/a>/)
  assert.match(html, /<main[^>]* id="content"/)

  const hero = html.match(/<img[^>]*>/g)?.find((tag) => tag.includes('alt="A woman in a long grey wool coat'))
  assert.ok(hero, 'the hero photograph with its alt text is missing')

  const source = hero.match(/ src="([^"]+)"/)[1].replaceAll('&amp;', '&')
  const photo = await fetch(new URL(source, shop.origin))
  assert.equal(photo.status, 200)
  assert.match(photo.headers.get('content-type'), /^image\//)
})

test('a file that does not exist answers 404 with the page that says so', async () => {
  const response = await fetch(`${shop.origin}/no-such-file.txt`)

  assert.equal(response.status, 404)
  assert.match(await response.text(), /<h1[^>]*>We cannot find this page<\/h1>/)
})

test('the page that says "not found" has a link home, in each language', async () => {
  for (const language of routing.locales) {
    const { NotFound } = JSON.parse(readFileSync(new URL(`../messages/${language}.json`, import.meta.url), 'utf8'))
    const html = await (await fetch(`${shop.origin}/${language}/no-such-page`)).text()
    const links = html.match(/<a[^>]*>[^<]*<\/a>/g) ?? []
    const home = links.find((tag) => tag.includes(`>${NotFound.home}<`))
    assert.ok(home?.includes(` href="/${language}"`), `${language}: no link home`)
  }
})

test('only Arabic pages have the two Arabic typefaces, in front of the Latin ones', async () => {
  const pages = {}
  for (const language of routing.locales) {
    pages[language] = await (await fetch(`${shop.origin}/${language}`)).text()
  }
  const sheets = [...new Set(pages.ar.match(/[^"]+\.css(?=")/g))]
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
  assert.match(pages.ar, /<a[^>]* class="[^"]*font-logo[^"]*"[^>]*>ZIWI</)

  for (const carrier of carriers) assert.ok(pages.ar.match(/<html[^>]*>/)[0].includes(carrier), `ar: no ${carrier}`)
  for (const language of routing.locales.filter((one) => one !== 'ar')) {
    const early = [...carriers, ...files].filter((name) => pages[language].includes(name))
    assert.deepEqual(early, [], `${language}: the page has an Arabic typeface`)
  }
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
