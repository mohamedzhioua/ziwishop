#!/usr/bin/env node
// `pnpm run map [--stage]` writes the two pages nobody types: docs/CODEBASE_MAP.md (each part of the code, what it
// does, what it uses) and work/INDEX.md (every ticket and plan with its state, and where each need stands). It reads the
// files git tracks, `parts` in package.json, each part's README.md, import lines, the test command of each app, and the
// files in docs/ and work/. A page is written only when its text differs, whole or not at all; `--stage` also adds the two
// pages to the commit. The commit hook runs it, so nobody has to. It comes from the zhioua-os starter base.
//
// It reads the working copy: a README.md that changed and was not added can put its new sentence in the map one commit
// early. An import path it cannot follow (somebody else's package, an alias of another form) is not counted.
//
// The two checks beside it (check-docs.mjs, check-work.mjs) use the reading half of this file.
import { mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { dirname, join, posix, resolve } from 'node:path'
import { capture, pathMatcher } from './verify.mjs'

export const USAGE = 'usage: pnpm run map [--stage]'
export const MAP = 'docs/CODEBASE_MAP.md'
export const INDEX = 'work/INDEX.md'
export const FORM = '_template.md'
export const ROOT = resolve(import.meta.dirname, '..')
const MAX_PARTS = 60
const MAX_DONE = 50
const MAX_LOOSE = 20
const MAX_PURPOSE = 120
const GIT_TIMEOUT = 60_000

const ENDINGS = ['ts', 'tsx', 'mts', 'cts', 'js', 'jsx', 'mjs', 'cjs', 'vue', 'svelte', 'astro']
export const CODE = new RegExp(`\\.(?:${ENDINGS.join('|')})$`)
export const CODE_GLOBS = ENDINGS.map((ending) => `*.${ending}`)

// git in the folder `root`, with stdin closed and a time limit; resolves what it printed.
export const gitIn = (root) => (args) => capture('git', args, { cwd: root, timeout: GIT_TIMEOUT })
export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`

// ---- reading Markdown ----------------------------------------------------------------

const hollow = (piece) => piece.replace(/[^\n]/g, ' ')

// The code spans of `text`: { start, end, text }. A span stays inside its paragraph, list item or table row.
export function codeSpans(text) {
  const runs = []
  let block = 0
  let at = 0
  for (const line of text.split('\n')) {
    if (/^\s*(?:$|[-*+>|#]|\d+[.)])/.test(line)) block += 1
    for (const run of line.matchAll(/`+/g)) runs.push({ at: at + run.index, size: run[0].length, block })
    at += line.length + 1
  }
  const following = new Map()
  const partner = new Array(runs.length)
  for (let i = runs.length - 1; i >= 0; i -= 1) {
    const key = `${runs[i].block} ${runs[i].size}`
    partner[i] = following.get(key)
    following.set(key, i)
  }
  const spans = []
  for (let i = 0; i < runs.length; i += 1) {
    if (partner[i] === undefined) continue
    const { at: start, size } = runs[i]
    const close = runs[partner[i]].at
    spans.push({
      start,
      end: close + size,
      text: text
        .slice(start + size, close)
        .replace(/\n/g, ' ')
        .trim(),
    })
    i = partner[i]
  }
  return spans
}

// `text` with its fenced blocks and comments blanked; every other character keeps its place.
export function prose(text) {
  let fence = null
  const out = text
    .split('\n')
    .map((line) => {
      const mark = /^[\s>]*(?:[-*+]\s+|\d+[.)]\s+)?(`{3,}|~{3,})(.*)$/.exec(line)
      if (fence === null) {
        if (!mark || (mark[1].startsWith('`') && mark[2].includes('`'))) return line
        fence = mark[1]
      } else if (mark && mark[1].startsWith(fence) && mark[2].trim() === '') fence = null
      return hollow(line)
    })
    .join('\n')
  const spans = codeSpans(out)
  const pieces = []
  let span = 0
  let done = 0
  for (let from = out.indexOf('<!--'); from >= 0; from = out.indexOf('<!--', Math.max(done, from + 4))) {
    while (span < spans.length && spans[span].end <= from) span += 1
    if (span < spans.length && spans[span].start < from) continue
    const end = out.indexOf('-->', from)
    if (end < 0) break
    pieces.push(out.slice(done, from), hollow(out.slice(from, end + 3)))
    done = end + 3
  }
  return pieces.join('') + out.slice(done)
}

// The text under `## <heading>`, up to the following heading of that level, or null when there is no such heading.
export function section(text, heading) {
  const plain = prose(text)
  const wanted = heading.toLowerCase()
  let start = -1
  for (const match of plain.matchAll(/^(#{1,2})[ \t]+(.*)$/gm)) {
    if (start >= 0) return text.slice(start, match.index)
    const name = match[2].replace(/[ \t]+#*[ \t]*$/, '').toLowerCase()
    if (match[1] === '##' && name === wanted) start = match.index + match[0].length
  }
  return start >= 0 ? text.slice(start) : null
}

// What somebody wrote in place of a form's own words: lines in italics, with `*` or `_`, and comments are the form's.
export const written = (text) =>
  text
    .replace(/<!--[^]*?-->/g, '')
    .replace(/^[ \t]*(?:[-*+][ \t]+)?(?:\*(?![\s*])[^*]*\*|_(?![\s_])[^_]*_)[ \t]*$/gm, '')
    .trim()

// What each line `<name>: ...` outside a fenced block says; `wrap`: with the lines that carry it on.
export function fields(text, name, wrap = false) {
  const lines = prose(text).split('\n')
  const out = []
  for (let i = 0; i < lines.length; i += 1) {
    if (!lines[i].startsWith(`${name}:`)) continue
    let value = lines[i].slice(name.length + 1)
    for (
      let j = i + 1;
      wrap && j < lines.length && /^[^\s#>|-]/.test(lines[j]) && !/^[A-Z]\w*:/.test(lines[j]);
      j += 1
    ) {
      value += `\n${lines[j]}`
    }
    out.push(written(value.trim()))
  }
  return out
}

// The letters of the needs, in the order of docs/requirements.md: shop front, buying, after the sale, admin, rules.
const KINDS = 'SBADR'
const rank = (need) => KINDS.indexOf(need[0]) * 10_000 + Number(need.slice(1))
// The needs a text names, in the order of that page.
export const needsIn = (text) =>
  [...new Set(text.match(/\b[SBADR][1-9]\d*\b/g) ?? [])].sort((a, b) => rank(a) - rank(b))

const title = (text) => /^#[ \t]+(\S.*?)[ \t]*$/m.exec(prose(text))?.[1] ?? null

// ---- reading the project -------------------------------------------------------------

const listOf = (output) => output.split('\0').filter((name) => name !== '')

// `git grep`: { file, line, text } for each line that matches. git answers exit 1 when nothing does.
export async function grep(git, pattern) {
  let output
  try {
    const args = ['grep', '--untracked', '--no-color', '--no-column', '-nzIE', '-e', pattern, '--', ...CODE_GLOBS]
    output = await git(args)
  } catch (error) {
    if (/exited 1$/.test(error?.message ?? '')) return []
    throw error
  }
  const out = []
  for (const row of output.split('\n')) {
    const match = /^([^\0]+)\0(\d+)[\0:](.*)$/.exec(row)
    if (match) out.push({ file: match[1], line: Number(match[2]), text: match[3].slice(0, 4000) })
  }
  return out
}

const lf = (text) => text.replace(/\r\n?/g, '\n')

function readText(file) {
  try {
    return lf(readFileSync(file, 'utf8'))
  } catch {
    return null
  }
}

// The project as git and the working copy hold it. `tracked` is git's list; `files` is what is there now: tracked or
// not yet added, and not deleted. `open` is true while anything is not committed. Rejects when git does not answer.
export async function readProject({ git, root = ROOT }) {
  // `status` may write the index anew, and on Windows a second git that reads it at that moment fails: so it may not.
  const asked = [
    git(['ls-files', '-z']),
    git(['--no-optional-locks', 'status', '--porcelain=v1', '-z', '-uall', '--no-renames']),
  ]
  // Both end before an error leaves: on Windows nobody can delete a folder that a git still runs in.
  await Promise.allSettled(asked)
  const [list, status] = await Promise.all(asked)
  if (list === '' && status === '' && (await git(['rev-parse', '--is-inside-work-tree'])).trim() !== 'true') {
    throw new Error('git did not answer')
  }
  const tracked = [...new Set(listOf(list))].sort()
  const changes = listOf(status).map((row) => ({ code: row.slice(0, 2), file: row.slice(3) }))
  const gone = new Set(changes.filter(({ code }) => code[1] === 'D').map(({ file }) => file))
  const added = changes.filter(({ code, file }) => code === '??' && !file.endsWith('/')).map(({ file }) => file)
  const files = [...new Set([...tracked.filter((file) => !gone.has(file)), ...added])].sort()
  const texts = new Map()
  // The pages first, 32 side by side: read one after the other, finished work alone takes seconds after some years.
  const pages = files.filter((file) => file.endsWith('.md'))
  const lane = async () => {
    for (let file = pages.pop(); file; file = pages.pop()) {
      texts.set(file, await readFile(join(root, file), 'utf8').then(lf, () => null))
    }
  }
  await Promise.all(Array.from({ length: 32 }, lane))
  const read = (file) => {
    if (!texts.has(file)) texts.set(file, readText(join(root, file)))
    return texts.get(file)
  }
  let pkg = null
  try {
    pkg = JSON.parse(read('package.json'))
  } catch {
    // not JSON: the checks say so, the map goes on with what it has
  }
  if (typeof pkg !== 'object' || Array.isArray(pkg)) pkg = null
  let imports = null
  const importLines = () => (imports ??= grep(git, IMPORT_LINE))
  return { git, root, tracked, files, open: changes.length > 0, read, pkg, importLines }
}

const trimmed = (pattern) => pattern.replace(/^\.\//, '').replace(/\/+$/, '')
const names = (value) =>
  Array.isArray(value) && value.length > 0 && value.every((item) => typeof item === 'string' && trimmed(item) !== '')
export const patternsOf = (pkg) => (names(pkg?.parts) ? pkg.parts.map(trimmed) : ['src/*'])

// True when the part `outer` holds the part `inner`, as an app holds its modules.
export const holds = (outer, inner) => inner.dir.startsWith(`${outer.dir}/`)

// The parts among `files`: a Map from a folder to { dir, page, count, name }. `parts` in package.json names the folders;
// a part's page is README.md, or _README.md where the framework would publish a README.md.
export function partsIn(files, pkg) {
  const patterns = patternsOf(pkg).map((pattern) => ({ depth: pattern.split('/').length, is: pathMatcher(pattern) }))
  const parts = new Map()
  for (const file of files) {
    const steps = file.split('/')
    const dirs = patterns
      .filter(({ depth }) => steps.length > depth)
      .map(({ depth, is }) => ({ dir: steps.slice(0, depth).join('/'), is }))
      .filter(({ dir, is }) => is(dir))
    for (const { dir } of dirs) if (!parts.has(dir)) parts.set(dir, { dir, page: null, count: 0, name: dir })
  }
  const known = new Set(files)
  const names = new Map()
  for (const part of parts.values()) {
    part.page = ['README.md', '_README.md'].map((page) => `${part.dir}/${page}`).find((page) => known.has(page)) ?? null
    const name = posix.basename(part.dir)
    names.set(name, (names.get(name) ?? 0) + 1)
  }
  for (const part of parts.values()) if (names.get(posix.basename(part.dir)) === 1) part.name = posix.basename(part.dir)
  for (const file of files) {
    const part = partOf(parts, file)
    // The makers' skills lie in the folder of an app, and are not its code.
    if (part && !/^\/\.(?:agents|claude)\//.test(file.slice(part.dir.length))) part.count += 1
  }
  return parts
}

// The folders with code where no pattern of `parts` begins: { dir, count, pack }. `pack`: it is a package, a folder with
// a package.json of its own. Another one counts from three code files on. The project's scripts and tests are none.
export function foldersWithoutPart(files, pkg) {
  const patterns = patternsOf(pkg).map((pattern) => pattern.split('/').map(pathMatcher))
  const covered = (dir) => patterns.some((is) => dir.split('/').every((step, i) => i >= is.length || is[i](step)))
  const packages = new Set(files.filter((file) => file.endsWith('/package.json')).map(posix.dirname))
  const counts = new Map()
  for (const file of files) {
    const top = file.split('/')[0]
    if (top === file || !CODE.test(file) || /^(?:\..*|docs|work|scripts|tests?|e2e)$/.test(top)) continue
    let dir = posix.dirname(file)
    while (dir !== '.' && !packages.has(dir)) dir = posix.dirname(dir)
    const holder = dir === '.' ? top : dir
    counts.set(holder, (counts.get(holder) ?? 0) + 1)
  }
  return [...counts]
    .map(([dir, count]) => ({ dir, count, pack: packages.has(dir) }))
    .filter(({ dir, count, pack }) => (pack || count > 2) && !covered(dir))
}

// The part that holds `path`: the deepest one.
export function partOf(parts, path) {
  for (let dir = path; dir !== '.' && dir !== '/'; dir = posix.dirname(dir)) if (parts.has(dir)) return parts.get(dir)
  return null
}

// A test file, by its name or by a test folder inside its part.
export const isTest = (file, part) =>
  /[.\-_](?:spec|test|e2e|bench)\.[a-z]+$/i.test(file) ||
  /(?:^|\/)(?:__tests__|__mocks__|tests?|e2e)\//.test(part ? file.slice(part.dir.length + 1) : file)

// ---- imports -------------------------------------------------------------------------

const IMPORT_LINE = `(from|import|require)[[:space:]]*['"]|(import|require)[[:space:]]*[(][[:space:]]*(/[*].*[*]/)?[[:space:]]*['"]`
// Finds each path that can lead to a file of this project: a path, or the name of one of its own `packages`.
function specifier(packages) {
  const own = [...packages.keys()].map((name) => name.replace(/[^\w@/-]/g, '\\$&'))
  const starts = ['\\.', 'src/', '[@~#]/', '\\$', ...own].join('|')
  const call = String.raw`\b(?:import|require)\s*\(\s*(?:\/\*.*?\*\/\s*)?`
  const lead = String.raw`(?:\b(?:from|import|require)\s*|${call})`
  return new RegExp(`${lead}(['"])((?:${starts})[^'"]*)\\1`, 'g')
}

// The packages of this repository by their names: a Map from a name to { dir, exports }.
function packagesIn(files, read) {
  const out = new Map()
  for (const file of files) {
    if (!file.endsWith('/package.json')) continue
    try {
      const { name, exports } = JSON.parse(read(file))
      if (typeof name === 'string' && name !== '') out.set(name, { dir: posix.dirname(file), exports })
    } catch {
      // not JSON: nothing can be imported by its name
    }
  }
  return out
}

// The file that the `exports` of a package give out under `path` ('.' or './x'), or undefined.
function givenOut(exports, path) {
  let door = exports?.[path]
  while (door !== null && typeof door === 'object') door = Object.values(door)[0]
  return typeof door === 'string' ? door : undefined
}

// True when the statement `head` (all of it before its path) brings in types only.
function typesOnly(head) {
  if (/^\s*(?:import|export)\s+type\s+(?!from\b)/.test(head)) return true
  const names = /^\s*(?:import|export)\s*\{([^}]*)\}\s*from\s*$/.exec(head)?.[1]
  if (names === undefined) return /\btypeof\s+import\s*\(\s*$/.test(head)
  const list = names.split(',').filter((name) => name.trim() !== '')
  return list.length > 0 && list.every((name) => /^\s*type\s/.test(name))
}

// Where a path of an import can lead, most likely first. `src/`, `@/`, `~/`, `#/` and `$` start at the `src` folder of
// the program that holds the file.
function targets(file, path) {
  const clean = path.replace(/\?.*$/, '')
  if (clean.startsWith('.')) return [posix.normalize(posix.join(posix.dirname(file), clean))]
  const at = `/${file}`.indexOf('/src/')
  const base = at < 0 ? '' : file.slice(0, at)
  if (clean.startsWith('src/')) return [posix.normalize(base + clean)]
  const rest = clean.slice(clean.startsWith('$') ? 1 : 2)
  return [posix.normalize(`${base}src/${rest}`), posix.normalize(base + rest)]
}

// The imports between files of this project: { file, line, target, part, door, types }. `target` is the file it leads
// to, or the path as written when no such file is there (only for a path that starts with a dot); `part` is the part of
// that target; `door` is true for what a package gives out by its package.json; `types()` says whether it brings in
// types only.
export async function importsIn(project, files, parts) {
  const known = new Set(files)
  const stems = new Map()
  for (const file of files) {
    if (!CODE.test(file)) continue
    const stem = file.replace(CODE, '')
    for (const key of [stem, stem.replace(/\.d$/, '')]) if (!stems.has(key)) stems.set(key, file)
  }
  const find = (path) =>
    known.has(path) ? path : (stems.get(path) ?? stems.get(path.replace(CODE, '')) ?? stems.get(`${path}/index`))
  const packages = packagesIn(files, project.read)
  const names = [...packages.keys()].sort((a, b) => b.length - a.length)
  // Where the name of an own package leads: { target, door }, or null when `path` is no such name.
  const byName = (path) => {
    const name = names.find((item) => path === item || path.startsWith(`${item}/`))
    if (name === undefined) return null
    const own = packages.get(name)
    const rest = path.slice(name.length + 1)
    const given = givenOut(own.exports, rest === '' ? '.' : `./${rest}`)
    const target = find(posix.join(own.dir, given ?? rest))
    return given === undefined && rest !== '' ? { target: target ?? null } : { target: target ?? own.dir, door: true }
  }
  const byPath = (file, path) => {
    const paths = targets(file, path)
    return { target: paths.map(find).find((to) => to !== undefined) ?? (path.startsWith('.') ? paths[0] : null) }
  }
  const pattern = specifier(packages)
  const out = []
  for (const { file, line, text } of await project.importLines()) {
    if (!known.has(file) || /^\s*(?:\/\/|\*|\/\*)/.test(text)) continue
    for (const match of text.matchAll(pattern)) {
      const { target, door = false } = byName(match[2]) ?? byPath(file, match[2])
      if (target === null || target.startsWith('..')) continue
      const types = () => {
        const head = text.slice(0, match.index) + match[0].slice(0, match[0].search(/['"]/))
        if (/\(\s*$/.test(head) && /^\s*\)\s*\.\s*[A-Z]/.test(text.slice(match.index + match[0].length))) return true
        if (/^\s*(?:import|export)\b/.test(head) || !/\bfrom\s*$/.test(head)) return typesOnly(head)
        const lines = (project.read(file) ?? '').split('\n')
        let first = line - 2
        while (first >= 0 && !/^\s*(?:import|export)\b/.test(lines[first])) first -= 1
        return typesOnly([...lines.slice(Math.max(first, 0), line - 1), head].join('\n'))
      }
      out.push({ file, line, target, part: partOf(parts, target), door, types })
    }
  }
  return out.sort((a, b) => (a.file === b.file ? a.line - b.line : a.file < b.file ? -1 : 1))
}

// ---- tickets and plans ---------------------------------------------------------------

const WORK = /^work\/(plans|tickets)\/(active|backlog|in-progress|done)\/(?:.+\/)?([^/]+)\.md$/

// The tickets and plans among `files`: { file, kind, state, number, title, needs, approved, text }. Their state is the
// folder they are in. `approved` holds what each `Approved:` line says.
export function workFiles(files, read) {
  const out = []
  for (const file of files) {
    const match = WORK.exec(file)
    if (!match || file.endsWith(`/${FORM}`)) continue
    const text = read(file) ?? ''
    out.push({
      file,
      kind: match[1] === 'plans' ? 'plan' : 'ticket',
      state: match[2],
      number: /^\d{2,3}(?=-)/.exec(match[3])?.[0] ?? null,
      title: title(text) ?? match[3],
      needs: needsIn(fields(text, 'Needs', true).join('\n')),
      approved: fields(text, 'Approved'),
      text,
    })
  }
  return out
}

export const isApproved = (work) => work.approved.length === 1 && work.approved[0] !== ''

// What is wrong with the names of numbered files: a line for each that is not `digits` digits and some words, such as
// 0018-three-languages.md, and for each two that share a number. Plans have two digits, tickets three, records four.
export function nameProblems(files, digits) {
  const out = []
  const shape = new RegExp(`^(\\d{${digits}})-\\S+\\.md$`)
  const first = new Map()
  for (const file of files) {
    const name = posix.basename(file)
    if (!name.endsWith('.md') || name === FORM || name === 'README.md') continue
    const number = shape.exec(name)?.[1]
    if (!number) out.push(`${file}: call it ${'N'.repeat(digits)}-two-or-three-words.md`)
    else if (!first.has(number)) first.set(number, file)
    else out.push(`${first.get(number)} and ${file} share a number: give the newer one the number after the highest`)
  }
  return out
}

// Each need of docs/requirements*.md, in its order: { need, file, text }. A need is a row of a table that starts with its
// number, or an item of a list; the text of a row is that line, the text of an item goes up to the following need.
export function needList(files, read) {
  const out = []
  for (const file of files) {
    if (!/^docs\/requirements[^/]*\.md$/.test(file)) continue
    const text = read(file) ?? ''
    const found = [
      ...prose(text).matchAll(
        /^\|[ \t]*([SBADR][1-9]\d*)[ \t]*\|.*$|^(?:[ \t]*[-*+][ \t]+|#{2,6}[ \t]+)[*`]*([SBADR][1-9]\d*)\b[*`]*[ \t]*[:.]|^#{1,6}[ \t]/gm,
      ),
    ]
    found.forEach((match, i) => {
      if (match[1]) out.push({ need: match[1], file, text: match[0] })
      if (match[2]) out.push({ need: match[2], file, text: text.slice(match.index, found[i + 1]?.index) })
    })
  }
  return out
}

// The same as a Map from the number to { file, text }: the first one, when two needs share a number.
export function requirements(files, read) {
  const out = new Map()
  for (const { need, file, text } of needList(files, read)) if (!out.has(need)) out.set(need, { file, text })
  return out
}

// True for a need whose text begins with "Dropped": it keeps its number, and nothing has to be built for it.
export const isDropped = ({ text }) => /^[^\n]*?\b[SBADR]\d+\b[*`]*[ \t]*[:.|][ \t*`_]*Dropped\b/i.test(text)

// The needs an owner decision changes: those at the start of a line of its list under "Changes".
export function changedNeeds(text) {
  const items = prose(section(text, 'Changes') ?? '').split('\n')
  const start =
    /^\s*[-*+]\s+(?:changes?\s+)?(?:the\s+)?(?:needs?\s+)?[*`]*([SBADR]\d+[*`]*(?:(?:\s*,\s*|\s+)(?:(?:and|to)\s+)?[*`]*[SBADR]\d+[*`]*)*)/
  return needsIn(items.map((item) => start.exec(item)?.[1] ?? '').join(' '))
}

// The needs of `before` that are gone from `now` or say something else there, though none of the owner decisions in
// `texts` changes them. A new line end, another list mark or another page is no change.
export function undecidedNeeds(before, now, texts) {
  const decided = new Set(texts.flatMap(changedNeeds))
  const said = (item) => {
    const own = /^#/.test(item.text) ? item.text : item.text.split(/\n[ \t]*\n(?=\S)/)[0]
    const plain = own.replace(/^[^]*?(?=\b[SBADR][1-9])/, '').replace(/^[ \t]*[-*+][ \t]/gm, '')
    return plain.replace(/\s+/g, ' ').trim()
  }
  const same = (need, item) => now.has(need) && said(now.get(need)) === said(item)
  return [...before].filter(([need, item]) => !same(need, item) && !decided.has(need)).map(([need]) => need)
}

// A test of a need: a file in an `acceptance` folder of any app, whose name starts with the number of the need, or with
// several of them, such as S12-S13-size-guide.test.ts.
export const ACCEPTANCE = /(?:^|\/)acceptance\/(?:.+\/)?((?:[SBADR]\d+-)+)[^/]*$/

const quoted = (text) => [...text.matchAll(/'([^'\n]*)'|"([^"\n]*)"/g)].map((match) => match[1] ?? match[2])

// What stands in `test: { ... }` of a settings file, without the objects inside it: an `include` in one of them, such as
// that of `coverage`, is not the list of the tests.
function testSettings(text) {
  const start = /\btest:\s*(?=\{)/.exec(text)
  if (!start) return ''
  let depth = 0
  let out = ''
  const rest = text.slice(start.index + start[0].length)
  for (const [token] of rest.matchAll(/'[^'\n]*'|"[^"\n]*"|\/\/.*|\/\*[^]*?\*\/|[^]/g)) {
    if (token === '}') depth -= 1
    if (depth === 1 && !/^\/[/*]/.test(token)) out += token
    if (token === '{') depth += 1
    if (depth === 0) break
  }
  return out
}

// The patterns of the tests that the script `test` of the app in `dir` runs, as they are written from that folder: what
// follows `node --test`, and for Vitest the list `include` of the settings it reads.
function testPatterns(dir, read) {
  const at = (name) => read(posix.join(dir, name))
  let script
  try {
    script = JSON.parse(at('package.json')).scripts.test
  } catch {
    // no such file, no JSON or no scripts: it runs nothing
  }
  if (typeof script !== 'string') return []
  const words = String.raw`(?:"[^"]*"|'[^']*'|[^&|;"'])*`
  const asked = [...script.matchAll(new RegExp(String.raw`\bnode\s${words}?--test\s(${words})`, 'g'))]
    .flatMap(([, rest]) => rest.match(/"[^"]*"|'[^']*'|\S+/g) ?? [])
    .map((word) => word.replace(/^["']|["']$/g, ''))
    .filter((word) => !word.startsWith('-'))
  if (/\bvitest\b/.test(script)) {
    const settings = testSettings(at('vitest.config.ts') ?? at('vite.config.ts') ?? '')
    asked.push(...quoted(/\binclude:\s*\[((?:'[^'\n]*'|"[^"\n]*"|[^\]'"])*)\]/.exec(settings)?.[1] ?? ''))
  }
  return asked.map((pattern) => pattern.replace(/^\.\//, ''))
}

// The tests of needs among `files`: { file, needs, runs }. A test that no command runs proves nothing: `runs` is true when
// a pattern of its app catches it. Its app is the closest folder above it with a package.json.
export function needTests(files, read) {
  const known = new Set(files)
  const patterns = new Map()
  return files.flatMap((file) => {
    const needs = needsIn(ACCEPTANCE.exec(file)?.[1] ?? '')
    if (needs.length === 0) return []
    let dir = posix.dirname(file)
    while (dir !== '.' && !known.has(`${dir}/package.json`)) dir = posix.dirname(dir)
    if (!patterns.has(dir)) patterns.set(dir, testPatterns(dir, read))
    const own = dir === '.' ? file : file.slice(dir.length + 1)
    return [{ file, needs, runs: patterns.get(dir).some((pattern) => posix.matchesGlob(own, pattern)) }]
  })
}
export const testedNeeds = (tests) => new Set(tests.filter(({ runs }) => runs).flatMap(({ needs }) => needs))

// ---- the two pages -------------------------------------------------------------------

// A path as the target of a link, and any text as the words of one.
const href = (path) => encodeURI(path).replace(/[()?#]/g, (char) => `%${char.charCodeAt(0).toString(16)}`)
const words = (text) =>
  text
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/(^|[^\\])([[\]])/g, '$1\\$2')
    .replace(/(^|[^\\])([[\]])/g, '$1\\$2')
const label = (path) => path.replace(/[\\`*_[\]<|]/g, '\\$&')

// The first sentence under "## Purpose", short enough for a table.
function purpose(part, read) {
  if (!part.page) return 'no README yet'
  const text = written(prose(section(read(part.page) ?? '', 'Purpose') ?? ''))
  const paragraph = text
    .split(/\n[ \t]*\n/)[0]
    .replace(/\s+/g, ' ')
    .trim()
  if (paragraph === '') return 'no purpose written yet'
  const linkless = paragraph.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
  let sentence = /^.*?[.!?](?=\s+[^\s\p{Ll}]|$)/u.exec(linkless)?.[0] ?? linkless
  if (sentence.length > MAX_PURPOSE) {
    sentence = sentence.slice(0, MAX_PURPOSE - 3).replace(/\s+\S*$/, '')
    if ((sentence.match(/`/g) ?? []).length % 2 === 1) sentence = sentence.slice(0, sentence.lastIndexOf('`'))
    sentence = `${sentence.trimEnd()}...`
  }
  return sentence.replace(/\\?\|/g, '\\|')
}

async function codeMap(project) {
  const files = project.tracked
  const parts = partsIn(files, project.pkg)
  const uses = new Map()
  for (const { file, part } of await importsIn(project, files, parts)) {
    const from = partOf(parts, file)
    if (!from || !part || from === part || holds(part, from) || isTest(file, from)) continue
    uses.set(from.dir, (uses.get(from.dir) ?? new Set()).add(part.name))
  }
  const heads = patternsOf(project.pkg).map((pattern) => pattern.split('*')[0].replace(/[^/]*$/, '') || pattern)
  const lines = [
    '# Code map',
    '',
    "Written by `scripts/map.mjs` from the code and from each part's `README.md`. Do not edit it: run `pnpm run map`.",
    '',
  ]
  const all = [...parts.values()].sort((a, b) => (a.dir < b.dir ? -1 : 1))
  const bare = foldersWithoutPart(files, project.pkg).map(({ dir, count }) => `\`${dir}/\` (${plural(count, 'file')})`)
  if (all.length === 0 && bare.length > 0) {
    const shown = `${bare.slice(0, 5).join(', ')}${bare.length > 5 ? ` and ${bare.length - 5} more` : ''}`
    const where = 'name such folders under `parts` in `package.json`'
    lines.push(`No part is named yet, and code lies in ${shown}: ${where}.`)
  } else if (all.length === 0) lines.push('The code has no part yet.')
  else {
    lines.push('| Part | What it does | Uses | Files |', '| --- | --- | --- | --- |')
    for (const part of all.slice(0, MAX_PARTS)) {
      const name = part.page ? `[${label(part.dir)}/](../${href(part.page)})` : `${label(part.dir)}/`
      const used = [...(uses.get(part.dir) ?? [])].sort().map(label).join(', ') || 'none'
      lines.push(`| ${name} | ${purpose(part, project.read)} | ${used} | ${part.count} |`)
    }
    if (all.length > MAX_PARTS) {
      lines.push('', `And ${all.length - MAX_PARTS} more: \`git ls-tree -d --name-only HEAD ${heads.join(' ')}\``)
    }
  }
  const folders = new Map()
  const loose = []
  for (const file of files) {
    const top = file.split('/')[0]
    if (top === file || top.startsWith('.') || top === 'docs' || top === 'work' || partOf(parts, file)) continue
    if (!heads.some((head) => head.split('/')[0] === top)) folders.set(top, (folders.get(top) ?? 0) + 1)
    else if (CODE.test(file)) loose.push(file)
  }
  const rest = []
  if (folders.size > 0) {
    rest.push(`Other folders: ${[...folders].map(([name, n]) => `\`${name}/\` ${plural(n, 'file')}`).join(', ')}.`)
  }
  if (loose.length > 0) {
    const more = loose.length > MAX_LOOSE ? ` and ${loose.length - MAX_LOOSE} more` : ''
    const shown = loose.slice(0, MAX_LOOSE).map((file) => `\`${file}\``)
    rest.push(`Code files in no part: ${shown.join(', ')}${more}.`)
  }
  if (rest.length > 0) lines.push('', rest.join(' '))
  return { text: `${lines.join('\n')}\n`, parts: all.length }
}

function workIndex({ tracked, read }) {
  const work = workFiles(tracked, read)
  // The plans first, then the tickets, each by its number.
  const key = (item) => `${item.kind} ${item.number ?? ''} ${item.file}`
  const sorted = [...work].sort((a, b) => (key(a) < key(b) ? -1 : 1))
  const line = (item) =>
    `- ${item.kind === 'plan' ? 'Plan' : 'Ticket'} [${words(item.title)}](${href(item.file.slice('work/'.length))})`
  const block = (heading, items) => ['', `## ${heading}`, '', ...(items.length > 0 ? items.map(line) : ['None.'])]
  const active = sorted.filter((item) => item.state === 'active')
  const done = sorted.filter((item) => item.state === 'done')
  const lines = [
    '# Work index',
    '',
    'Written by `scripts/map.mjs` from the files in this folder. Do not edit it: run `pnpm run map`.',
    ...block(
      'Waiting for approval',
      active.filter((item) => !isApproved(item)),
    ),
    ...block(
      'Being built',
      sorted.filter((item) => item.state === 'in-progress' || (item.state === 'active' && isApproved(item))),
    ),
    ...block(
      'Not started',
      sorted.filter((item) => item.state === 'backlog'),
    ),
    ...block('Done', done.slice(0, MAX_DONE)),
  ]
  if (done.length > MAX_DONE) lines.push('', `And ${done.length - MAX_DONE} more: \`git ls-files "work/*/done/*.md"\``)

  const naming = (items) => new Set(items.flatMap((item) => item.needs))
  const tested = testedNeeds(needTests(tracked, read))
  const finished = naming(done)
  const open = naming(work.filter((item) => item.state !== 'done'))
  const roadmap = new Set(needsIn(prose(read('work/ROADMAP.md') ?? '')))
  const records = tracked.filter((file) => /^docs\/adr\/.+\.md$/.test(file) && !file.endsWith(`/${FORM}`))
  const decided = new Set(records.flatMap((file) => needsIn(read(file) ?? '')))
  const places = [
    ['Built, with a test', (need) => tested.has(need) && (finished.has(need) || !open.has(need))],
    ['In a ticket or a plan', (need) => finished.has(need) || open.has(need)],
    ['On the roadmap', (need) => roadmap.has(need)],
    ['Only in a decision, nothing built or planned', (need) => decided.has(need)],
    ['Named nowhere', () => true],
  ].map(([name, fits]) => ({ name, fits, needs: [] }))
  const wanted = [...requirements(tracked, read)].filter(([, item]) => !isDropped(item))
  for (const need of needsIn(wanted.map(([need]) => need).join(' ')))
    places.find(({ fits }) => fits(need)).needs.push(need)
  lines.push('', '## Needs', '', ...places.map(({ name, needs }) => `- ${name}: ${needs.join(', ') || 'none'}.`))
  return { text: `${lines.join('\n')}\n`, works: work.length }
}

// The two pages as they should read now: { pages: [[file, text]], parts, works }.
export async function pagesOf(project) {
  const map = await codeMap(project)
  const index = workIndex(project)
  return {
    pages: [
      [MAP, map.text],
      [INDEX, index.text],
    ],
    parts: map.parts,
    works: index.works,
  }
}

// Replaces a page whole: a new file beside it, then a rename over it.
function replace(file, text) {
  const temp = `${file}.${process.pid}.tmp`
  mkdirSync(dirname(file), { recursive: true })
  try {
    writeFileSync(temp, text)
    renameSync(temp, file)
  } catch (error) {
    try {
      unlinkSync(temp)
    } catch {
      // it was never written
    }
    throw error
  }
}

// What the two checks have in common: `check(project, { fail, note })` resolves what it read. Prints each problem and note
// after `word`, then one last line. Resolves the exit code: 0 good, 1 problems, 2 usage.
export async function runCheck(
  word,
  usage,
  check,
  { argv = process.argv.slice(2), root = ROOT, git = gitIn(root), log = console.log },
) {
  if (argv.length > 0) {
    log(usage)
    return 2
  }
  const problems = []
  const notes = []
  let seen
  try {
    const say = { fail: (code, text) => problems.push(`${code}: ${text}`), note: (text) => notes.push(text) }
    seen = await check(await readProject({ git, root }), say)
  } catch (error) {
    if (error instanceof TypeError) throw error
    problems.splice(0, problems.length, 'git-failed: git did not answer')
  }
  for (const text of problems) log(`${word}: FAIL ${text}`)
  for (const text of notes) log(`${word}: note: ${text}`)
  log(`${word}: ${problems.length > 0 ? `FAILED (${plural(problems.length, 'problem')})` : `ok (${seen})`}`)
  return problems.length > 0 ? 1 : 0
}

export async function main({ argv = process.argv.slice(2), root = ROOT, git = gitIn(root), log = console.log } = {}) {
  if (argv.length > 1 || (argv.length === 1 && argv[0] !== '--stage')) {
    log(USAGE)
    return 2
  }
  let project
  let result
  try {
    project = await readProject({ git, root })
    result = await pagesOf(project)
  } catch (error) {
    if (error instanceof TypeError) throw error
    log('map: FAILED: git did not answer')
    return 1
  }
  for (const [page, text] of result.pages) {
    if (project.read(page) === text) continue
    try {
      replace(join(root, page), text)
    } catch (error) {
      log(`map: FAILED: ${page} could not be written (${error.code ?? error.message})`)
      return 1
    }
    log(`map: wrote ${page}`)
  }
  if (argv[0] === '--stage') {
    try {
      await git(['add', '--', MAP, INDEX])
    } catch {
      log(`map: FAILED: git could not add ${MAP} and ${INDEX} to the commit`)
      return 1
    }
  }
  log(`map: ok (${plural(result.parts, 'part')}, ${plural(result.works, 'work file')})`)
  return 0
}

if (import.meta.main) process.exitCode = await main()
