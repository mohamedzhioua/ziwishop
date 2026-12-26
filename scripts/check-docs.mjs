#!/usr/bin/env node
// `pnpm run docs:check` keeps the pages true: the two generated pages, the pages of the first day, links, the names of
// files and commands, empty pages, the index in docs/README.md, each part's README.md, the programs, packages, modules
// and tables that a page must name, the borders between parts, sizes, the numbers of decisions and needs, needs that an
// owner decision changed, and the version of each package. It writes nothing. Each problem is one line that says what is
// wrong, where, and what to do; a note never fails. It comes from the zhioua-os starter base.
//
// It reads the living pages: AGENTS.md and CLAUDE.md of the repository and of each app, README.md, GLOSSARY.md, docs/,
// work/ and each part's page. Forms, decisions, research, done/ and the generated pages are left out: nobody rewrites
// them.
// When a rule here refuses right work twice, docs/how-to/grow.md says what to do.
import { Buffer } from 'node:buffer'
import { lstatSync } from 'node:fs'
import { join, posix } from 'node:path'
import {
  CODE,
  FORM,
  INDEX,
  MAP,
  changedNeeds,
  codeSpans,
  foldersWithoutPart,
  holds,
  importsIn,
  isTest,
  nameProblems,
  needList,
  pagesOf,
  partOf,
  partsIn,
  plural,
  prose,
  requirements,
  runCheck,
  section,
  written,
} from './map.mjs'
import { pathMatcher } from './verify.mjs'

export const USAGE = 'usage: pnpm run docs:check'
const DOCS_INDEX = 'docs/README.md'
const VERSIONS = 'docs/reference/docs-sources.md'
const C4 = 'docs/architecture/c4-model.md'
const API_DESIGN = 'docs/architecture/backend-design.md'
const DATA_MODEL = 'docs/architecture/data-model.md'
// The pages that every project has from its first day, beside at least one in docs/conventions/. The two generated pages
// have a check of their own.
const FIRST_DAY = [
  'README.md',
  'AGENTS.md',
  'CLAUDE.md',
  'GLOSSARY.md',
  DOCS_INDEX,
  'docs/requirements.md',
  'docs/open-questions.md',
  'docs/devops-ci-note.md',
  'docs/adr/README.md',
  `docs/adr/${FORM}`,
  C4,
  API_DESIGN,
  'docs/how-to/release.md',
  'docs/how-to/grow.md',
  VERSIONS,
  'docs/templates/part-readme.md',
  'work/README.md',
  'work/HANDOFF.md',
  'work/ROADMAP.md',
  `work/plans/${FORM}`,
  `work/tickets/${FORM}`,
]
const HEADINGS = ['Purpose', 'What others may use', 'Rules for this part', 'Check', 'What can fail']
const LEFT_OUT = [
  'docs/adr/',
  'docs/client-decisions/',
  'docs/research/',
  'docs/templates/',
  'work/plans/done/',
  'work/tickets/done/',
]
const MODULES = 'apps/api/src/modules'
// The pages name this folder before it is there: the first module of the API makes it.
const MAY_BE_ABSENT = [MODULES]
const MANY_FILES = 100

const isWork = (page) => /^work\/(?:plans|tickets)\//.test(page)
const isGuide = (page) => /(?:^|\/)(?:AGENTS|CLAUDE)\.md$/.test(page)
const isRecord = (page) => /^docs\/adr\/(?:.+\/)?\d{4}-[^/]*\.md$/.test(page)
const isLiving = (file) =>
  /^(?:(?:apps|packages)\/[^/]+\/)?(?:AGENTS|CLAUDE)\.md$/.test(file) ||
  ['README.md', 'GLOSSARY.md'].includes(file) ||
  (/^(?:docs|work)\/.*\.md$/.test(file) &&
    ![MAP, INDEX].includes(file) &&
    !/(?:^|\/)CHANGELOG\.md$/.test(file) &&
    !file.endsWith(`/${FORM}`) &&
    !LEFT_OUT.some((folder) => file.startsWith(folder)))

// [lines, KiB, what to do at the limit] of a living page or a record, or null when it has none.
function limitOf(page, isPartPage) {
  if (page === 'AGENTS.md') return [120, 16, "move one part's rule to its README.md, one subject to docs/conventions/"]
  if (/^apps\/[^/]+\/AGENTS\.md$/.test(page)) return [60, 24, 'move what is no rule of this app to its README.md']
  if (isRecord(page)) return [40, 24, 'keep the choice and its reasons, and move the detail to the page it is about']
  if (page === 'work/HANDOFF.md') return [60, 8, 'keep what the following session needs']
  if (page === 'work/ROADMAP.md') return [300, 32, 'join lines']
  if (page.startsWith('work/tickets/')) return [100, 12, 'cut the ticket in two, or write a plan']
  if (page.startsWith('work/plans/')) return [300, 32, 'cut it into two plans']
  if (/^docs\/requirements[^/]*\.md$|^docs\/open-questions\.md$|^GLOSSARY\.md$/.test(page)) {
    return [300, 32, 'cut it by area, such as docs/requirements-billing.md']
  }
  if (page.startsWith('docs/reference/')) return null
  return [200, 24, isPartPage ? 'cut it by subject, or cut the part in two' : 'cut it by subject']
}

// ---- links and names in a page -------------------------------------------------------

const blank = (piece) => piece.replace(/[^\n]/g, ' ')

// `text` without the blocks a maker's tool marks as its own (a comment that says begin or start, and its end).
function withoutMakers(text, fill = blank) {
  const marks = [...text.matchAll(/<!--([^]*?)-->/g)]
  const names = marks.map((mark) => mark[1].trim().toLowerCase())
  let out = ''
  let done = 0
  names.forEach((name, i) => {
    const end = name.replace(/(^|[^a-z])(?:begin|start)(?![a-z])/, '$1end')
    const close = end === name || marks[i].index < done ? -1 : names.indexOf(end, i + 1)
    if (close < 0) return
    out += text.slice(done, marks[i].index)
    done = marks[close].index + marks[close][0].length
    out += fill(text.slice(marks[i].index, done))
  })
  return out + text.slice(done)
}

// Each line that starts with "- Never " names what must not be there; so do the lines that carry it on.
function withoutNever(text) {
  let never = false
  const lines = text.split('\n').map((line) => {
    never = /^\s*[-*+] Never /.test(line) || (never && /^\s+(?![-*+] )\S/.test(line))
    return never ? blank(line) : line
  })
  return lines.join('\n')
}

// The line number of ascending places in `text`.
function lineCounter(text) {
  let line = 1
  let at = 0
  return (place) => {
    for (let end = text.indexOf('\n', at); end >= 0 && end < place; end = text.indexOf('\n', at)) {
      line += 1
      at = end + 1
    }
    return line
  }
}

const INLINE =
  /\]\(\s*(<[^<>\n]*>|[^\s()<>]*(?:\([^\s()<>]*\)[^\s()<>]*)*)\s*(?:(?:"[^"\n]*"|'[^'\n]*'|\([^()\n]*\))\s*)?\)/g
const DEFINED = /^ {0,3}\[[^\]^][^\]\n]*\]:[ \t]*(<[^<>\n]*>|\S+)/gm

// The links of a page: { line, target }. A quoted line of a ticket or a plan is somebody's own words, and stays as it is.
export function linksOf(page, text) {
  let plain = prose(text)
  const pieces = []
  let done = 0
  for (const { start, end } of codeSpans(plain)) {
    pieces.push(plain.slice(done, start), blank(plain.slice(start, end)))
    done = end
  }
  plain = pieces.join('') + plain.slice(done)
  if (isWork(page)) plain = plain.replace(/^[ \t]*>.*$/gm, blank)
  const lineAt = lineCounter(plain)
  return [...plain.matchAll(INLINE), ...plain.matchAll(DEFINED)]
    .sort((a, b) => a.index - b.index)
    .map((match) => ({ line: lineAt(match.index), target: match[1].replace(/^<|>$/g, '') }))
}

// Where a link leads inside this project, or null: another site, a place on the same page, or outside the repository.
export function leadsTo(page, target) {
  if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(target)) return null
  let path = target.replace(/[?#].*$/, '')
  try {
    path = decodeURIComponent(path)
  } catch {
    // not encoded: taken as it is written
  }
  if (path === '') return null
  return inside(path.startsWith('/') ? path.slice(1) : posix.join(posix.dirname(page), path))
}

function inside(path) {
  const clean = posix.normalize(path).replace(/\/$/, '')
  return clean === '..' || clean.startsWith('../') ? null : clean
}

// What is a pattern or a sample, not a name; and what each person has alone, such as .claude/settings.local.json.
const NO_NAME = /[\s<>*{}|\u2026]|\.\.\.|NNNN|\.local(?:\.|$)/

// The names in the code spans of a page: { line, name, paths } for a path (any of `paths` will do) and
// { line, name, script, of } for a command; `of` is the package a `--filter` names.
function namesOf(page, text, tops) {
  const plain = withoutNever(prose(withoutMakers(text)))
  const lineAt = lineCounter(plain)
  const out = []
  for (const span of codeSpans(plain)) {
    const line = lineAt(span.start)
    for (const command of span.text.split('&&')) {
      const [said, of, script] = /^\s*pnpm (?:--filter (\S+) )?run ([A-Za-z\d][\w:.-]*)(?=\s|$)/.exec(command) ?? []
      if (script) out.push({ line, name: said.trim(), script, of })
    }
    const name = span.text
    if (!name.includes('/') || NO_NAME.test(name)) continue
    const path = name.replace(/[?#:].*$/, '').replace(/([^./])\.$/, '$1')
    if (!path.startsWith('./') && !tops.has(path.split('/')[0])) continue
    const paths = [inside(path), inside(posix.join(posix.dirname(page), path))].filter((place) => place !== null)
    if (paths.length > 0) out.push({ line, name, paths })
  }
  return out
}

// The first link on the way to a path, or null. pnpm links each package into the node_modules of the app that uses it.
function linkOn(root, path) {
  const steps = path.split('/')
  for (let n = 1; n <= steps.length; n += 1) {
    const place = steps.slice(0, n).join('/')
    const what = lstatSync(join(root, place), { throwIfNoEntry: false })
    if (what?.isSymbolicLink()) return place
    if (!what?.isDirectory()) return null
  }
  return null
}

// Those of `paths` that git ignores: they are made on each machine, so their absence is no fault. Each is asked as a file
// and as a folder that holds one; a path that ends in `/` would match an empty line in a .gitignore with Windows line ends.
// Of a path that leads through a link only the link is asked: on Linux git refuses the whole question for one such path.
async function ignoredBy({ git, root }, paths) {
  const questions = new Map(
    paths.map((path) => {
      const link = linkOn(root, path)
      return [path, link ? [link] : [path, `${path}/-`]]
    }),
  )
  const asked = [...new Set([...questions.values()].flat())]
  const yes = new Set()
  for (let i = 0; i < asked.length; i += 100) {
    try {
      const answer = await git(['-c', 'core.quotePath=false', 'check-ignore', '--', ...asked.slice(i, i + 100)])
      for (const path of answer.split('\n')) yes.add(path)
    } catch {
      // exit 1: none of them. Any other failure leaves them named, for a person to look at.
    }
  }
  return new Set(paths.filter((path) => questions.get(path).some((one) => yes.has(one))))
}

// ---- the borders between parts -------------------------------------------------------

// What a part offers, as tests of a path: each code span under "What others may use" that starts with `./`. Null
// without that heading: `part-readme` says so.
function offerOf(part, read) {
  const text = part.page ? section(read(part.page) ?? '', 'What others may use') : null
  if (text === null) return null
  const offers = codeSpans(prose(text))
    .map((span) => span.text.split(/\s/)[0])
    .filter((name) => name.startsWith('./'))
    .map((name) => posix.join(part.dir, name))
  const tests = offers.flatMap((path) => [path, path.replace(CODE, ''), path.replace(/\/?$/, '/')].map(pathMatcher))
  return (target) => tests.some((is) => is(target) || is(target.replace(CODE, '')))
}

// The shortest way from `start` back to itself, or null.
function circleFrom(start, uses) {
  const before = new Map()
  const queue = [start]
  for (const dir of queue) {
    for (const used of [...(uses.get(dir) ?? [])].sort()) {
      if (used === start) {
        const way = [start]
        for (let at = dir; at !== start; at = before.get(at)) way.unshift(at)
        return [start, ...way]
      }
      if (before.has(used)) continue
      before.set(used, dir)
      queue.push(used)
    }
  }
  return null
}

async function checkBorders(project, parts, fail) {
  const uses = new Map()
  const offers = new Map([...parts.values()].map((part) => [part, offerOf(part, project.read)]))
  for (const found of await importsIn(project, project.files, parts)) {
    const from = partOf(parts, found.file)
    // A module may use what its own app shares; the app uses a module by its door like everyone else.
    if (!from || !found.part || from === found.part || holds(found.part, from) || isTest(found.file, from)) continue
    const offered = offers.get(found.part)
    if (offered && !found.door && !offered(found.target)) {
      const what = `${found.file}:${found.line} uses ${found.target}, which ${found.part.page} does not offer`
      fail('front-door', `${what}: use a file listed there, or list this one under "What others may use"`)
    }
    if (holds(from, found.part)) continue
    const used = uses.get(from.dir) ?? new Set()
    uses.set(from.dir, used)
    if (!used.has(found.part.dir) && !found.types()) used.add(found.part.dir)
  }
  const told = new Set()
  for (const dir of [...uses.keys()].sort()) {
    const way = told.has(dir) ? null : circleFrom(dir, uses)
    if (!way) continue
    for (const step of way) told.add(step)
    const names = way.map((step) => parts.get(step).name).join(' -> ')
    fail('circle', `${names}: move what both need into a part of its own, or join them`)
  }
}

// ---- needs and packages --------------------------------------------------------------

function checkNeeds({ files, read }, fail) {
  const needs = requirements(files, read)
  const first = new Map()
  for (const { need, file } of needList(files, read)) {
    if (!first.has(need)) first.set(need, file)
    else {
      const both = `${first.get(need)} and ${file} both hold ${need}`
      fail('need-twice', `${both}: give the newer one the number after the highest`)
    }
  }
  for (const file of files) {
    const number = /^docs\/client-decisions\/(?:.+\/)?(\d{4})-[^/]*\.md$/.exec(file)?.[1]
    if (!number) continue
    for (const need of changedNeeds(read(file) ?? '')) {
      const { file: page, text } = needs.get(need) ?? { file: 'docs/requirements.md', text: '' }
      if (new RegExp(`owner\\s+decisions?\\b[^.;]*\\b${number}\\b`, 'i').test(text)) continue
      fail(
        'need-not-updated',
        `${file} changes ${need}, and ${need} in ${page} does not name "owner decision ${number}"`,
      )
    }
  }
}

// Every package of every package.json has a row in docs/reference/docs-sources.md, and the row says the version in use.
function checkVersions({ files, read }, fail) {
  const rows = new Map()
  for (const line of prose(read(VERSIONS) ?? '').split('\n')) {
    const [name, version] = line
      .split('|')
      .slice(1, 3)
      .map((cell) => cell.trim().replace(/`/g, ''))
    if (version !== undefined) rows.set(name, version)
  }
  for (const file of files.filter((name) => /^(?:(?:apps|packages)\/[^/]+\/)?package\.json$/.test(name))) {
    let pkg
    try {
      pkg = JSON.parse(read(file))
    } catch {
      fail('version-row', `${file} could not be read as JSON`)
      continue
    }
    for (const [name, version] of Object.entries({ ...pkg.dependencies, ...pkg.devDependencies })) {
      if (version.startsWith('workspace:') || rows.get(name) === version) continue
      const says = rows.has(name) ? `its row says ${rows.get(name)}` : 'it has no row'
      fail('version-row', `${file} has ${name} at ${version}, and in ${VERSIONS} ${says}: correct the row`)
    }
  }
}

// A page that holds only headings, comments and a form's own lines in italics says nothing.
function checkEmpty(pages, read, fail) {
  for (const page of pages) {
    if (isGuide(page)) continue
    const text = written(read(page) ?? '').replace(/^#{1,6}[ \t].*$/gm, '')
    if (!/[\p{L}\p{N}]/u.test(text)) fail('empty-page', `${page} says nothing yet: write it, or take it away`)
  }
}

// ---- the pages that must be there, and what they must name ---------------------------

function checkFirstDay(files, fail) {
  const there = new Set(files)
  const rule = 'every project has it from its first day: write it, or put it back'
  for (const page of FIRST_DAY) if (!there.has(page)) fail('page-missing', `${page} is not there, and ${rule}`)
  if (files.some((file) => /^docs\/conventions\/.+\.md$/.test(file))) return
  fail('page-missing', 'docs/conventions/ holds no page, and every project has one from its first day: write it')
}

// True when `text` names the folder `dir` itself, with or without a slash at its end. A path into it or a longer name does
// not.
function namesFolder(text, dir) {
  const name = dir.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`(?<![\\w/.-])${name}/?(?![\\w/-]|\\.\\w)`).test(text)
}

// Each program and package stands on the C4 page by its folder, in the text or in a picture. Each module of the API stands
// on the page of its design, and each table on the data page, by its name in backticks. All letter for letter.
function checkNamed({ files, read }, parts, fail) {
  const inBackticks = (page) => new Set(codeSpans(prose(read(page) ?? '')).map((span) => span.text))
  const [modules, tables] = [inBackticks(API_DESIGN), inBackticks(DATA_MODEL)]
  const c4 = written(read(C4) ?? '')
  const leftOut = (what, page, name) => {
    // A page of the first day that is missing as a whole is told by checkFirstDay.
    if (FIRST_DAY.includes(page) && !files.includes(page)) return
    fail('left-out', `${what} is not named in ${page}: say there what it is, and write it as \`${name}\``)
  }
  for (const { dir } of parts.values()) {
    const [name, holder] = [posix.basename(dir), posix.dirname(dir)]
    if (holder === MODULES && !modules.has(name)) leftOut(`${dir}/`, API_DESIGN, name)
    if (['apps', 'packages'].includes(holder) && !namesFolder(c4, dir)) leftOut(`${dir}/`, C4, dir)
  }
  for (const file of files.filter((name) => /^apps\/api\/.*\.prisma$/.test(name))) {
    for (const [, table] of (read(file) ?? '').matchAll(/^[ \t]*model[ \t]+(\w+)[ \t]*\{/gm)) {
      if (!tables.has(table)) leftOut(`the table ${table} of ${file}`, DATA_MODEL, table)
    }
  }
}

// ---- the whole check -----------------------------------------------------------------

function checkSizes(pages, partPages, read, { fail, note }) {
  for (const page of pages) {
    const limit = limitOf(page, partPages.has(page))
    if (!limit) continue
    const [most, kib, advice] = limit
    const text = withoutMakers(read(page) ?? '', () => '')
    const lines = text.split('\n').length - (text.endsWith('\n') || text === '' ? 1 : 0)
    const size = Buffer.byteLength(text) / 1024
    if (lines > most) fail('too-long', `${page}: ${lines} lines, limit ${most}: ${advice}`)
    else if (size > kib) fail('too-long', `${page}: ${size.toFixed(1)} KiB, limit ${kib} KiB: ${advice}`)
    else if (lines > most * 0.9) note(`${page} has ${lines} of ${most} lines`)
    else if (size > kib * 0.9) note(`${page} has ${size.toFixed(1)} of ${kib} KiB`)
  }
}

function checkIndex(files, read, fail) {
  const led = linksOf(DOCS_INDEX, read(DOCS_INDEX) ?? '').map(({ target }) => leadsTo(DOCS_INDEX, target) ?? '')
  const entries = new Set()
  for (const file of files) {
    const [top, first, ...rest] = file.split('/')
    if (top !== 'docs' || first.startsWith('.') || file === DOCS_INDEX) continue
    if (rest.length > 0) entries.add(`docs/${first}/`)
    else if (first.endsWith('.md')) entries.add(file)
  }
  for (const entry of entries) {
    if (led.some((path) => path === entry || `${path}/`.startsWith(entry))) continue
    const what = `${entry}: ${DOCS_INDEX} does not lead to it`
    fail('not-in-index', `${what}: add a row, or move it to the folder of its kind`)
  }
}

function checkParts(parts, read, fail) {
  for (const { dir, page } of parts.values()) {
    if (!page) {
      fail('part-readme', `${dir}/: no README.md: copy docs/templates/part-readme.md`)
      continue
    }
    const text = read(page) ?? ''
    for (const heading of HEADINGS) {
      const body = section(text, heading)
      if (body === null) fail('part-readme', `${page}: no heading "${heading}"`)
      else if (heading === 'Purpose' && written(body) === '') fail('part-readme', `${page}: "## Purpose" is empty`)
    }
  }
}

async function checkLeads(project, pages, fail) {
  const { files, read, pkg } = project
  const there = new Set(['.', MAP, INDEX, ...MAY_BE_ABSENT, ...files])
  for (const file of files) {
    for (let dir = posix.dirname(file); !there.has(dir); dir = posix.dirname(dir)) there.add(dir)
  }
  const tops = new Set(files.filter((file) => file.includes('/')).map((file) => file.split('/')[0]))
  const scriptsOf = (page) => {
    const own = `${posix.dirname(page)}/package.json`
    try {
      return { ...pkg?.scripts, ...(there.has(own) ? JSON.parse(read(own)).scripts : {}) }
    } catch {
      return { ...pkg?.scripts }
    }
  }
  const packages = new Map()
  for (const file of files.filter((name) => /^(?:apps|packages)\/[^/]+\/package\.json$/.test(name))) {
    try {
      const { name, scripts } = JSON.parse(read(file))
      packages.set(name, scripts ?? {})
    } catch {
      // the version rule says so
    }
  }
  const missing = []
  for (const page of pages) {
    const text = read(page) ?? ''
    for (const { line, target } of linksOf(page, withoutMakers(text))) {
      const path = leadsTo(page, target)
      if (path === null || there.has(path)) continue
      const what = `${page}:${line} leads to ${target}, which does not exist`
      missing.push({ code: 'dead-link', paths: [path], text: `${what}: correct the link or add the file` })
    }
    if (isWork(page)) continue
    const scripts = scriptsOf(page)
    for (const { line, name, script, of, paths } of namesOf(page, text, tops)) {
      const known = of ? (packages.get(of) ?? {}) : scripts
      if (script ? !pkg || Object.hasOwn(known, script) : paths.some((path) => there.has(path))) continue
      const what = `${page}:${line} names ${name}, which does not exist`
      const fix = 'name what is there now, or write it without backticks when it is only a place where a file may be'
      missing.push({ code: 'dead-name', paths: paths ?? [], text: `${what}: ${fix}` })
    }
  }
  const asked = [...new Set(missing.flatMap(({ paths }) => paths))]
  const ignored = asked.length > 0 ? await ignoredBy(project, asked) : new Set()
  for (const code of ['dead-link', 'dead-name']) {
    for (const item of missing) {
      if (item.code === code && !item.paths.some((path) => ignored.has(path))) fail(code, item.text)
    }
  }
}

function noteFoldersWithoutPart(files, pkg, note) {
  const folders = foldersWithoutPart(files, pkg).map(({ dir, count }) => `${dir}/ (${plural(count, 'file')})`)
  if (folders.length === 0) return
  const what = `no part covers the code in ${folders.join(', ')}, so nothing checks it`
  note(`${what}: name such folders under "parts" in package.json, and "src/*" too when src/ holds parts`)
}

function noteFullFolders(files, note) {
  const counts = new Map()
  for (const file of files) {
    if (!/^(?:docs|work)\//.test(file)) continue
    const dir = posix.dirname(file)
    counts.set(dir, (counts.get(dir) ?? 0) + 1)
  }
  for (const [dir, n] of counts) {
    if (n > MANY_FILES) note(`${dir}/ has more than ${MANY_FILES} files: see docs/how-to/grow.md`)
  }
}

async function check(project, { fail, note }) {
  const { files, read, pkg } = project
  for (const [page, text] of (await pagesOf(project)).pages) {
    if (read(page) === text) continue
    if (project.open) note(`${page} is not what the script writes now: the commit writes it`)
    else fail('stale', `${page} is not what the script writes now: run "pnpm run map" and add it`)
  }
  const parts = partsIn(files, pkg)
  const partPages = new Set([...parts.values()].map((part) => part.page).filter(Boolean))
  const pages = files.filter((file) => isLiving(file) || partPages.has(file))
  checkFirstDay(files, fail)
  await checkLeads(project, pages, fail)
  checkIndex(files, read, fail)
  checkEmpty(pages, read, fail)
  checkParts(parts, read, fail)
  checkNamed(project, parts, fail)
  await checkBorders(project, parts, fail)
  checkSizes(pages, partPages, read, { fail, note })
  // Nobody writes a record again, so one that is nearly full gets no note.
  checkSizes(files.filter(isRecord), partPages, read, { fail, note: () => {} })
  for (const folder of ['docs/adr/', 'docs/client-decisions/']) {
    for (const text of nameProblems(
      files.filter((file) => file.startsWith(folder)),
      4,
    ))
      fail('name', text)
  }
  checkNeeds(project, fail)
  checkVersions(project, fail)
  if (!pkg) note('package.json could not be read: the names of commands were not checked')
  noteFoldersWithoutPart(files, pkg, note)
  noteFullFolders(files, note)
  return `${plural(pages.length, 'page')}, ${plural(parts.size, 'part')}`
}

export const main = (options = {}) => runCheck('docs', USAGE, check, options)

if (import.meta.main) process.exitCode = await main()
