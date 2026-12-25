// The texts of both fronts stand in all three languages: the same keys, the same arguments, nothing that is empty or
// cannot be read, and the signs of each language. The first half reads the real files. The second half breaks each rule.
import assert from 'node:assert/strict'
import { globSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { basename, dirname, resolve } from 'node:path'
import { describe, test } from 'node:test'

const root = resolve(import.meta.dirname, '../..')
const LANGUAGES = ['ar', 'en', 'fr']

// What puts a text on a page of the admin. The shop front's next-intl does it with the same package.
const { createTranslator } = createRequire(resolve(root, 'apps/admin/package.json'))('use-intl/core')

// Together they use each plural form: Arabic has six, French three, English two.
const COUNTS = [0, 1, 2, 3, 11, 100, 1_000_000]

const STRAIGHT = 'has a straight apostrophe, which the message format reads as a sign of its own: write ’'
// For each language a pattern for the text on the page, what to say, and a pattern for the text in the file. The last one
// also looks into a form that none of the numbers above leads to, such as "=5 {" or the branch of a select.
const SIGNS = {
  ar: [/,(?!\d)|[;?]/, 'has a Latin sign: write ، ؛ ؟', /[\u0600-\u06ff]\s*[,;?]/],
  fr: [
    /(?<![\u00a0\u202f?!])[?!]|(?<![\u00a0\u202f])(?:[;»]|:(?=\s|$))|«(?![\u00a0\u202f])/,
    'needs a non-breaking space beside : ; ? ! « »',
    / [:;?!»]|« /,
  ],
}

// { Bag: { pieces: 'text' } } becomes [['Bag.pieces', 'text']].
const flat = (texts, path = '') =>
  Object.entries(texts).flatMap(([key, value]) =>
    typeof value === 'object' ? flat(value, `${path}${key}.`) : [[path + key, value]],
  )

// The names of the arguments of a text. In "{n, plural, one {# of {all}}}" the second brace opens a text and not an
// argument, so only every other depth holds names.
function argumentsOf(text) {
  const names = new Set()
  let depth = 0
  for (const [sign, name] of text.matchAll(/\{\s*(\w*)|\}/g)) {
    depth += sign === '}' ? -1 : 1
    if (sign !== '}' && depth % 2 === 1) names.add(name)
  }
  return [...names].sort()
}

/** What is wrong with the texts of one front, given as { ar, en, fr }. */
function problems(texts) {
  const found = LANGUAGES.filter((language) => !texts[language]).map((language) => `${language} is missing`)
  if (found.length > 0) return found

  const rows = Object.fromEntries(LANGUAGES.map((language) => [language, new Map(flat(texts[language]))]))
  for (const key of new Set(LANGUAGES.flatMap((language) => [...rows[language].keys()]))) {
    const wanted = argumentsOf(rows.en.get(key) ?? '').join(', ')
    for (const language of LANGUAGES) {
      const text = rows[language].get(key)
      const say = (what) => found.push(`${language}: ${key} ${what}`)
      if (text === undefined || text.trim() === '') {
        say('has no text')
        continue
      }
      const names = argumentsOf(text)
      const tags = [...text.matchAll(/<(\w+)/g)].map(([, tag]) => [tag, (inside) => inside])
      const errors = []
      const onError = ({ code }) => errors.push(code)
      const write = createTranslator({ locale: language, messages: texts[language], onError })
      const lines = COUNTS.map((count) =>
        write.markup(key, Object.fromEntries([...tags, ...names.map((name) => [name, count])])),
      )
      if (errors.length > 0) {
        say(`cannot be read: ${errors[0]}`)
        continue
      }
      const given = names.join(', ')
      if (rows.en.has(key) && given !== wanted) say(`has the arguments "${given}", English has "${wanted}"`)
      if (text.includes("'")) say(STRAIGHT)
      const [onPage, what, inFile] = SIGNS[language] ?? []
      if (what && (inFile.test(text) || lines.some((line) => onPage.test(line)))) say(what)
    }
  }
  return found
}

describe('the texts of', () => {
  const folders = new Map()
  for (const file of globSync('apps/*/{messages,src/messages}/*.json', { cwd: root })) {
    const folder = dirname(file).replaceAll('\\', '/')
    const texts = folders.get(folder) ?? {}
    texts[basename(file, '.json')] = JSON.parse(readFileSync(resolve(root, file), 'utf8'))
    folders.set(folder, texts)
  }

  test('both fronts are found', () => {
    assert.deepEqual([...folders.keys()].sort(), ['apps/admin/src/messages', 'apps/storefront/messages'])
  })

  for (const [folder, texts] of folders) {
    test(`${folder} are complete`, () => assert.deepEqual(problems(texts), []))
  }
})

describe('the check of the texts', () => {
  const pieces = {
    ar: '{count, plural, other {# من {all}}}',
    en: '{count, plural, one {# of {all}} other {# of {all}}}',
    fr: '{count, plural, other {# sur {all}}}',
  }
  const front = () => structuredClone(Object.fromEntries(LANGUAGES.map((l) => [l, { Bag: { pieces: pieces[l] } }])))

  test('green: the same arguments in another order and another plural', () => {
    assert.deepEqual(problems(front()), [])
  })

  test('green: the signs of each language, a number with its own comma, a clock and an address', () => {
    const texts = front()
    texts.ar.Bag.pieces = '{count, plural, other {#؛ {all}؟}}، 10:30'
    texts.en.Bag.pieces = '{count}, "{all}"? https://shop.example'
    texts.fr.Bag.pieces = '« {count} » : {all} ?! 10:30 https://shop.example'
    assert.deepEqual(problems(texts), [])
  })

  test('green: a link inside a sentence', () => {
    const texts = front()
    texts.ar.Bag.pieces = 'اقرأ <link>الشروط</link>، {count} من {all}'
    texts.en.Bag.pieces = 'Read the <link>terms</link>: {count} of {all}'
    texts.fr.Bag.pieces = 'Lire les <link>conditions</link>, {count} sur {all}'
    assert.deepEqual(problems(texts), [])
  })

  test('red: a key holds a dot', () => {
    const texts = Object.fromEntries(LANGUAGES.map((language) => [language, { 'Bag.pieces': 'ZIWI' }]))
    assert.deepEqual(
      problems(texts),
      LANGUAGES.map((language) => `${language}: Bag.pieces cannot be read: MISSING_MESSAGE`),
    )
  })

  for (const [what, change, says] of [
    ['a language is missing', (t) => delete t.ar, ['ar is missing']],
    ['a text is missing', (t) => delete t.fr.Bag.pieces, ['fr: Bag.pieces has no text']],
    ['a text is empty', (t) => (t.ar.Bag.pieces = ' '), ['ar: Bag.pieces has no text']],
    ['a text is left over', (t) => (t.fr.Bag.old = 'x'), ['ar: Bag.old has no text', 'en: Bag.old has no text']],
    [
      'an argument has another name',
      (t) => (t.fr.Bag.pieces = '{nombre} sur {all}'),
      ['fr: Bag.pieces has the arguments "all, nombre", English has "all, count"'],
    ],
    ['a brace is open', (t) => (t.ar.Bag.pieces = '{count'), ['ar: Bag.pieces cannot be read: INVALID_MESSAGE']],
    ['an apostrophe is straight', (t) => (t.fr.Bag.pieces = "{count} d'{all}"), [`fr: Bag.pieces ${STRAIGHT}`]],
    [
      'French has a plain space before a sign',
      (t) => (t.fr.Bag.pieces = '{count} sur {all} ?'),
      [`fr: Bag.pieces ${SIGNS.fr[1]}`],
    ],
    [
      'French has a plain space in a form that no number of ours leads to',
      (t) => (t.fr.Bag.pieces = '{count, plural, =5 {Cinq sur {all} !} other {# sur {all}}}'),
      [`fr: Bag.pieces ${SIGNS.fr[1]}`],
    ],
    [
      'a link is not closed',
      (t) => (t.fr.Bag.pieces = '<link>{count} sur {all}'),
      ['fr: Bag.pieces cannot be read: INVALID_MESSAGE'],
    ],
    [
      'French has no space before a sign',
      (t) => (t.fr.Bag.pieces = '{count} sur {all}!'),
      [`fr: Bag.pieces ${SIGNS.fr[1]}`],
    ],
    [
      'French has no space inside its quotation marks',
      (t) => (t.fr.Bag.pieces = '«{count}» sur {all}'),
      [`fr: Bag.pieces ${SIGNS.fr[1]}`],
    ],
    ['Arabic has a Latin sign', (t) => (t.ar.Bag.pieces = '{count} قطعة, {all}'), [`ar: Bag.pieces ${SIGNS.ar[1]}`]],
    [
      'Arabic has a Latin sign after an argument',
      (t) => (t.ar.Bag.pieces = '{count} من {all}?'),
      [`ar: Bag.pieces ${SIGNS.ar[1]}`],
    ],
    [
      'Arabic has a Latin sign in one plural form',
      (t) => (t.ar.Bag.pieces = '{count, plural, few {# قطع; {all}} other {# قطعة {all}}}'),
      [`ar: Bag.pieces ${SIGNS.ar[1]}`],
    ],
    [
      'a plural has no "other"',
      (t) => (t.en.Bag.pieces = '{count, plural, one {# of {all}}}'),
      ['en: Bag.pieces cannot be read: INVALID_MESSAGE'],
    ],
    [
      'the word "plural" is misspelt',
      (t) => (t.fr.Bag.pieces = '{count, plurral, other {# sur {all}}}'),
      ['fr: Bag.pieces cannot be read: INVALID_MESSAGE'],
    ],
  ]) {
    test(`red: ${what}`, () => {
      const texts = front()
      change(texts)
      assert.deepEqual(problems(texts), says)
    })
  }
})
