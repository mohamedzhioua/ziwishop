// The texts of both fronts stand in all three languages: the same keys, the same arguments, nothing empty, and the signs
// of each language. The first half reads the real files. The second half breaks each rule once.
import assert from 'node:assert/strict'
import { globSync, readFileSync } from 'node:fs'
import { basename, dirname, resolve } from 'node:path'
import { describe, test } from 'node:test'

const root = resolve(import.meta.dirname, '../..')
const LANGUAGES = ['ar', 'en', 'fr']

// { Bag: { pieces: 'text' } } becomes [['Bag.pieces', 'text']].
const flat = (texts, path = '') =>
  Object.entries(texts).flatMap(([key, value]) =>
    typeof value === 'object' ? flat(value, `${path}${key}.`) : [[path + key, value]],
  )

// The names of the arguments of a text, or null when a brace is not closed. In "{n, plural, one {# of {all}}}" the
// second brace opens a text and not an argument, so only every other depth holds names.
function argumentsOf(text) {
  const names = new Set()
  let depth = 0
  for (const [sign, name] of text.matchAll(/\{\s*(\w*)|\}/g)) {
    depth += sign === '}' ? -1 : 1
    if (depth < 0) return null
    if (sign !== '}' && depth % 2 === 1) names.add(name)
  }
  return depth === 0 ? [...names].sort().join(', ') : null
}

const SIGNS = [
  [/'/, 'has a straight apostrophe, which the message format reads as a sign of its own: write ’'],
  [/ [:;?!»]|« /, 'needs a non-breaking space beside : ; ? ! « »', 'fr'],
  [/[\u0600-\u06ff]\s*[,;?]/, 'has a Latin sign after an Arabic letter: write ، ؛ ؟', 'ar'],
]

/** What is wrong with the texts of one front, given as { ar, en, fr }. */
function problems(texts) {
  const found = LANGUAGES.filter((language) => !texts[language]).map((language) => `${language} is missing`)
  if (found.length > 0) return found

  const rows = Object.fromEntries(LANGUAGES.map((language) => [language, new Map(flat(texts[language]))]))
  for (const key of new Set(LANGUAGES.flatMap((language) => [...rows[language].keys()]))) {
    const wanted = argumentsOf(rows.en.get(key) ?? '')
    for (const language of LANGUAGES) {
      const text = rows[language].get(key)
      const say = (what) => found.push(`${language}: ${key} ${what}`)
      if (text === undefined || text.trim() === '') {
        say('has no text')
        continue
      }
      const given = argumentsOf(text)
      if (given === null) say('has a brace that is not closed')
      else if (rows.en.has(key) && wanted !== null && given !== wanted)
        say(`has the arguments "${given}", English has "${wanted}"`)
      for (const [sign, what, only] of SIGNS) if ((!only || only === language) && sign.test(text)) say(what)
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
    ['a brace is open', (t) => (t.ar.Bag.pieces = '{count'), ['ar: Bag.pieces has a brace that is not closed']],
    ['an apostrophe is straight', (t) => (t.fr.Bag.pieces = "{count} d'{all}"), [`fr: Bag.pieces ${SIGNS[0][1]}`]],
    [
      'French has a plain space before a sign',
      (t) => (t.fr.Bag.pieces = '{count} sur {all} ?'),
      [`fr: Bag.pieces ${SIGNS[1][1]}`],
    ],
    ['Arabic has a Latin sign', (t) => (t.ar.Bag.pieces = '{count} قطعة, {all}'), [`ar: Bag.pieces ${SIGNS[2][1]}`]],
  ]) {
    test(`red: ${what}`, () => {
      const texts = front()
      change(texts)
      assert.deepEqual(problems(texts), says)
    })
  }
})
