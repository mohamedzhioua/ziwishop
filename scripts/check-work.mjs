#!/usr/bin/env node
// `pnpm run work:check` keeps work/ true and the judges unchanged: the approval line of a plan, also of one that has
// started, the folder that says how far a work is, the proof of finished work, the branch of started work, the pages that
// a plan changes, a test for each need that is done, tests that somebody switched off, the link in the handoff, and the
// numbers of tickets and plans. A test of a need, or a setting that decides what "passing" means, may differ from main
// only when the approved plan of this branch says that it changes, and a need only when a new owner decision changes it.
// It writes nothing. Each problem is one line that says what is wrong, where, and what to do; a note never fails. It comes
// from the zhioua-os starter base.
//
// "Main" is the commit this branch shares with origin/HEAD, else origin/main, else main. When that commit does not hold
// the finished foundation yet, or git cannot find it (a new repository, a shallow clone), a note says that nothing was
// compared. It cannot guard itself.
import { posix } from 'node:path'
import { linksOf, leadsTo } from './check-docs.mjs'
import {
  ACCEPTANCE,
  CODE,
  FORM,
  codeSpans,
  fields,
  grep,
  isApproved,
  isDropped,
  nameProblems,
  needTests,
  plural,
  prose,
  requirements,
  runCheck,
  section,
  testedNeeds,
  undecidedNeeds,
  workFiles,
  written,
} from './map.mjs'
import { pathMatcher } from './verify.mjs'

export const USAGE = 'usage: pnpm run work:check'
const HANDOFF = 'work/HANDOFF.md'
const PLAN_FORM = `work/plans/${FORM}`
const CHANGES = 'Tests and settings that change'
const DOCS = 'Docs that change'
const NOT_COMPARED = 'changed tests, settings and docs were not compared'
const FOUNDATION = /^work\/plans\/done\/(?:.+\/)?00-[^/]*\.md$/

// What decides what "passing" means, in the repository's own folder and in the folder of each app; `judges` in
// package.json adds more. The tests of needs (S1-...) are told by their names (ACCEPTANCE).
const JUDGES = [
  '.github/workflows/verify.yml',
  'eslint.config.js',
  'eslint.config.mjs',
  'tsconfig*.json',
  'vite.config.ts',
  'vitest.config.ts',
  'knip.json',
  'commitlint.config.mjs',
  'lefthook.yml',
  '.markdownlint-cli2.yaml',
  '.prettierrc.json',
  '.prettierignore',
  '.secretlintrc.json',
  '.secretlintignore',
  '.release-it.json',
  '.claude/settings.json',
  'scripts/agents-sync.mjs',
  'scripts/audit-prod.mjs',
  'scripts/check-docs.mjs',
  'scripts/check-work.mjs',
  'scripts/guard.mjs',
  'scripts/map.mjs',
  'scripts/staged.mjs',
  'scripts/verify.mjs',
  'scripts/test/',
]

// A new file that a tool of the checks reads in place of a setting that is there, or beside it.
const RIVAL =
  /(?:^|\/)(?:\.(?:eslint|prettier|secretlint|markdownlint|commitlint|lefthook|knip|release-it|editorconfig)[^/]*|(?:eslint|prettier|commitlint|release-it|knip|vite|vitest)\.config\.\w+|(?:lefthook(?:-local)?|knip|release-it)\.(?:jsonc?|ya?ml|toml))$/

const listOf = (output) => output.split('\0').filter((name) => name !== '')

// ---- against main --------------------------------------------------------------------

// What git prints for a question it may have no answer to: '' then.
const ask = (git, args) =>
  git(args).then(
    (output) => output.trim(),
    () => '',
  )

// The commit this branch shares with main, or null when git finds none.
export async function baseOf(git) {
  for (const ref of ['refs/remotes/origin/HEAD', 'refs/remotes/origin/main', 'refs/heads/main']) {
    const tip = await ask(git, ['rev-parse', '--verify', '--quiet', `${ref}^{commit}`])
    if (tip) return (await ask(git, ['merge-base', tip, 'HEAD'])) || null
  }
  return null
}

// The files git tracks that differ from `base`, in the working copy or in what is staged: a Map from a file to A, M, D
// or T.
async function differences(git, base) {
  const out = new Map()
  const kind = ['--name-status', '--no-renames', '-z']
  const against = (where) => git(['--no-optional-locks', 'diff', ...where, ...kind, base, '--'])
  for (const output of await Promise.all([against([]), against(['--cached'])])) {
    const cells = listOf(output)
    for (let i = 0; i + 1 < cells.length; i += 2) if (out.get(cells[i + 1]) !== 'M') out.set(cells[i + 1], cells[i])
  }
  return out
}

// Every file that differs from `base`: committed, staged, changed and new.
export async function changedPaths(git, base) {
  const added = listOf(await git(['ls-files', '--others', '--exclude-standard', '-z']))
  return [...new Set([...(await differences(git, base)).keys(), ...added])].sort()
}

// The lines of `text` that say what changes: an item that begins with "Changed:" and what stands below it, up to one
// that begins with "New:". "Changed: none" says nothing. scripts/guard.mjs reads them in the same way.
const KIND =
  /^[ \t]*(?:[-*+][ \t]+)?(?:\*\*|__)?(new|changed)(?:\*\*|__)?[ \t]*:(?:\*\*|__)?[ \t]*(?:(none|nothing)\b)?/i
export function changedLines(text) {
  let open = false
  const lines = text.split('\n').filter((line) => {
    const kind = KIND.exec(line)
    if (kind) open = kind[1].toLowerCase() === 'changed' && !kind[2]
    return open
  })
  return lines.join('\n')
}

// True when `plan` says that `file`, or a folder above it, changes; with `key` also that word, for one value of a file.
function names(plan, file, key) {
  const text = changedLines(section(plan.text, CHANGES) ?? '')
  const said = [...text.split(/[\s`,;()[\]"'*]+/), ...codeSpans(prose(text)).map((span) => span.text)]
  const words = said.map((word) => word.replace(/^\.\//, '').replace(/[.:]+$/, ''))
  if (key && !words.includes(key)) return false
  return words.some((word) => word === file || (word.includes('/') && file.startsWith(word.replace(/\/?$/, '/'))))
}

const strings = (value) => (Array.isArray(value) ? value.filter((item) => typeof item === 'string' && item !== '') : [])

// The scripts among `names` that one package.json had, and that do something else now or are gone.
const changedScripts = (file, names, before, now) =>
  [...names]
    .filter((name) => before.scripts?.[name] !== undefined && before.scripts[name] !== now.scripts?.[name])
    .map((name) => [`${file}: the script "${name}"`, file, name])

// The scripts of the packages that these scripts of the project run, such as `pnpm -r run lint`.
const runs = (names, scripts) =>
  new Set(
    [...names].flatMap((name) => [...(scripts?.[name] ?? '').matchAll(/\brun ([\w:.-]+)/g)].map(([, run]) => run)),
  )

// What decides "passing" and is not what `base` has: [what to call it, its file, the name of the value in it]. A setting
// counts in the project's own folder and in the folder of each package. `was` reads a package.json on main, `is` reads
// it here.
async function changedJudges(changes, files, was, is) {
  const [before, now] = [await was('package.json'), is('package.json')]
  const judges = [...JUDGES, ...strings(before?.judges), ...strings(now?.judges)].map(pathMatcher)
  const own = [...files, ...changes.keys()].filter((file) => file.endsWith('/package.json'))
  const packages = new Set(own.map((file) => posix.dirname(file)))
  const isJudge = (file) => {
    const local = packages.has(posix.dirname(file)) ? posix.basename(file) : file
    return ACCEPTANCE.test(file) || judges.some((matches) => matches(file) || matches(local))
  }
  const out = []
  for (const [file, status] of changes) {
    if (status === 'A' ? RIVAL.test(file) : isJudge(file)) out.push([file, file])
  }
  if (!before || !now) return out
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
  if (before.stages !== undefined && !same(before.stages, now.stages)) {
    out.push(['package.json: the list "stages"', 'package.json', 'stages'])
  }
  const names = new Set(['verify', 'staged', ...strings(before.stages), 'unused', 'audit:prod'])
  out.push(...changedScripts('package.json', names, before, now))
  const inPackages = runs(names, before.scripts)
  for (const [file, status] of changes) {
    if (status === 'A' || !file.endsWith('/package.json')) continue
    const [then, today] = [await was(file), is(file)]
    out.push(...(then && today ? changedScripts(file, inPackages, then, today) : [[file, file]]))
  }
  return out
}

function parsed(text) {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

// The needs that say something else than on main, where `there` were the files, though no new owner decision changes
// them.
async function checkChangedNeeds({ git, files, read }, { base, there, changes }, fail) {
  const pages = there.filter((file) => /^docs\/requirements[^/]*\.md$/.test(file))
  if (!pages.some((page) => changes.has(page))) return
  const old = new Map()
  for (const page of pages) old.set(page, await ask(git, ['show', `${base}:${page}`]))
  const before = requirements(pages, (page) => old.get(page))
  const now = requirements(files, read)
  const known = new Set(there)
  const decisions = files.filter((file) => /^docs\/client-decisions\/.+\.md$/.test(file) && !known.has(file))
  const texts = decisions.map((file) => read(file) ?? '')
  for (const need of undecidedNeeds(before, now, texts)) {
    const what = now.has(need) ? 'does not say what it says on main' : 'is gone'
    const fix = 'put it back, or record what the owner said, with its number at the start of a line under "Changes"'
    fail('need-changed', `${need} ${what}, and no new file in docs/client-decisions/ changes it: ${fix}`)
  }
}

// The pages that a plan names under "Docs that change": each path in backticks there, which ends in .md or leads into a
// folder of this project. A command such as `docs:check` is none. Null when the plan has no such heading.
function changingDocs(plan, files) {
  const text = section(plan.text, DOCS)
  if (text === null) return null
  const tops = new Set(files.map((file) => file.split('/')[0]))
  const isPage = (path) => path.endsWith('.md') || (path.includes('/') && tops.has(path.split('/')[0]))
  return codeSpans(prose(text))
    .map((span) => span.text.replace(/[?#:].*$/, '').replace(/^\.\//, ''))
    .filter((path) => !/\s/.test(path) && isPage(path))
}

// The pages under "Docs that change" that are as they were, though the plan is done here and not on main, where `done`
// lists the finished work. A page has changed when main has another one, or none, and also when a commit of that plan
// touched it: a plan can go to main in pieces.
async function checkChangedDocs({ git, files, tracked }, works, { done, changes }, fail) {
  const known = new Set(tracked)
  const changed = [...changes.keys(), ...files.filter((file) => !known.has(file))]
  for (const plan of works) {
    const pages = plan.kind === 'plan' && plan.state === 'done' ? changingDocs(plan, files) : null
    if (!pages || done.has(posix.basename(plan.file))) continue
    const line = `Work: plan-${plan.number}`
    const log = ['-c', 'core.quotePath=false', 'log', '--format=', '--name-only', '--grep', `^${line}$`]
    const touched = [...changed, ...(await ask(git, log)).split('\n')]
    // A folder counts with its slash and without.
    const isAsItWas = (page) => ![page, page.replace(/\/?$/, '/')].map(pathMatcher).some((is) => touched.some(is))
    for (const page of pages.filter(isAsItWas)) {
      const what = `${page} stands under "${DOCS}" and is as it was: main has the same, and no commit with "${line}" touched it`
      fail('not-done', `${plan.file}: ${what}: change it, or take it off that list and say why in the log`)
    }
  }
}

// The rules that need main: changed judges, changed needs, the docs of a plan that is done and newly approved plans.
// `branch` is the open one, or ''. Resolves the files that were in done/ there, or null when this clone does not hold the
// history of main.
async function againstMain(project, works, branch, { fail, note }) {
  const { git, files, read } = project
  const base = await baseOf(git)
  if (!base) {
    const shallow = (await ask(git, ['rev-parse', '--is-shallow-repository'])) === 'true'
    const why = shallow
      ? 'this clone does not hold the history of main'
      : 'main does not hold the finished foundation yet'
    note(`${why}: ${NOT_COMPARED}`)
    return shallow ? null : new Set()
  }
  const folders = ['docs', 'work/plans', 'work/tickets']
  const there = listOf(await git(['ls-tree', '-r', '--name-only', '-z', base, '--', ...folders]))
  const at = new Map(there.map((file) => [posix.basename(file), file]))
  const changes = await differences(git, base)
  const plans = works.filter((work) => work.kind === 'plan' && isApproved(work))
  for (const plan of plans) {
    const old = at.get(posix.basename(plan.file))
    if (old === plan.file && !changes.has(old)) continue
    const line = old ? fields(await ask(git, ['show', `${base}:${old}`]), 'Approved').join('\n') : ''
    if (line !== plan.approved[0]) note(`approved since main: ${plan.file}`)
  }
  const done = new Set(there.filter((file) => /^work\/.*\/done\//.test(file)).map((file) => posix.basename(file)))
  if (!there.some((file) => FOUNDATION.test(file))) {
    note(`main does not hold the finished foundation yet: ${NOT_COMPARED}`)
    return new Set()
  }
  await checkChangedNeeds(project, { base, there, changes }, fail)
  await checkChangedDocs(project, works, { done, changes }, fail)
  const was = async (file) => parsed(await ask(git, ['show', `${base}:${file}`]))
  // An approval belongs to one branch. On a server often none is open: then every approved plan counts.
  const approving = plans.filter(
    (plan) =>
      (plan.state === 'active' || !done.has(posix.basename(plan.file))) &&
      (branch === '' || fields(plan.text, 'Branch').join() === branch),
  )
  for (const [what, file, key] of await changedJudges(changes, files, was, (file) => parsed(read(file)))) {
    if (approving.some((plan) => names(plan, file, key))) continue
    const line = `write it in a line "- Changed: ..." under "${CHANGES}" in the plan of this branch`
    fail(
      'needs-approval',
      `${what} decides what passing means and is not what main has: put it back, or ${line}, with its whole path from the project's folder, and ask the owner to approve that plan`,
    )
  }
  return done
}

// ---- tickets, plans and the handoff --------------------------------------------------

function checkForms({ files, read }, works, fail) {
  for (const { file, kind, approved } of works) {
    if (kind !== 'plan' || approved.length === 1) continue
    const rule = 'a plan has exactly one line that starts with "Approved:"'
    fail('approved-line', `${file}: ${rule}, and this one has ${approved.length}`)
  }
  if (files.includes(PLAN_FORM) && fields(read(PLAN_FORM) ?? '', 'Approved').some((value) => value !== '')) {
    fail('approved-line', `${PLAN_FORM}: the form's "Approved:" line stays empty`)
  }
}

// A ticket or a plan beside its folders, or in a folder of another name, has no state, so no other rule and no line of the index would see it.
const FOLDERS = { plans: ['active', 'done'], tickets: ['backlog', 'in-progress', 'done'] }

function checkPlaces(files, fail) {
  for (const file of files) {
    const [, kind, folder, name] = /^work\/(plans|tickets)\/(?:([^/]+)\/(?:.+\/)?)?([^/]+\.md)$/.exec(file) ?? []
    if (!kind || FOLDERS[kind].includes(folder) || name === FORM || name === 'README.md') continue
    const places = FOLDERS[kind].map((state) => `work/${kind}/${state}/`)
    const last = places.pop()
    fail('misplaced', `${file} is in no folder that says its state: move it to ${places.join(', ')} or ${last}`)
  }
}

function checkDone(works, fail) {
  for (const work of works.filter(({ state }) => state === 'done')) {
    if (written(section(work.text, 'Proof') ?? '') === '') {
      const fix = 'write the command and the line it printed, or move the file back'
      fail('not-done', `${work.file}: "## Proof" is empty: ${fix}`)
    }
    const open = prose(work.text).match(/^[ \t]*[-*+][ \t]+\[ \]/gm)?.length ?? 0
    if (open > 0) fail('not-done', `${work.file}: ${open} item${open === 1 ? ' is' : 's are'} not ticked`)
    if (work.kind === 'plan' && work.approved.length === 1 && !isApproved(work)) {
      fail('not-done', `${work.file}: its "Approved:" line is empty`)
    }
  }
}

// Started work names its branch. A plan has started when it does so, and when the branch with the name of its file is
// open: then it needs the owner's yes. checkForms tells a plan with no "Approved:" line, or with two.
function checkBranches(works, branch, fail) {
  for (const work of works) {
    const { file, state, approved } = work
    const named = fields(work.text, 'Branch')[0]
    if (state === 'in-progress' || (state === 'active' && isApproved(work))) {
      if (!named) fail('no-branch', `${file}: fill its "Branch:" line`)
    } else if (state === 'active' && approved.length === 1 && (named || branch === posix.basename(file, '.md'))) {
      const started = named ? 'its "Branch:" line is filled' : 'the branch with its name is open'
      const fix = `ask the owner before anything of it is built, and until then ${named ? 'empty that line' : 'leave that branch'}`
      fail('not-approved', `${file}: ${started}, and its "Approved:" line is empty: ${fix}`)
    }
  }
}

// An approved plan says which pages it makes untrue. The form's own words name none.
function checkDocsNamed(works, files, fail) {
  for (const plan of works) {
    if (plan.kind !== 'plan' || plan.state !== 'active' || !isApproved(plan)) continue
    const pages = changingDocs(plan, files)
    if (pages?.length > 0 || /^[ \t]*(?:[-*+][ \t]+)?none\b/im.test(section(plan.text, DOCS) ?? '')) continue
    const lack = pages ? `it names no page under "${DOCS}"` : `it has no heading "${DOCS}"`
    const fix = 'write there each page that it makes untrue, with its whole path in backticks, or "None"'
    fail('docs-not-named', `${plan.file}: ${lack}: ${fix}`)
  }
}

// Which needs a started, approved or finished work serves. Without the history of main (`wasDone` is null) nobody can
// tell what was finished long ago, so finished work is left out. The foundation serves them all.
function checkNeeds({ files, read }, works, wasDone, fail) {
  const tests = needTests(files, read)
  const tested = testedNeeds(tests)
  const known = requirements(files, read)
  for (const work of works) {
    const { file, state, needs, number } = work
    if (state === 'done' && (wasDone === null || wasDone.has(posix.basename(file)))) continue
    if (state === 'backlog' || (state === 'active' && !isApproved(work))) continue
    const missing = needs.filter((need) => !known.has(need))
    if (needs.length === 0 && number !== '00' && !/\bnone\b/i.test(fields(work.text, 'Needs', true).join(' '))) {
      const fix = 'write the numbers of docs/requirements.md that it serves, or "none"'
      fail('needs-line', `${file}: its "Needs:" line names no need: ${fix}`)
    }
    if (missing.length > 0 && known.size > 0) {
      const lack = 'and no docs/requirements*.md holds that: correct the number'
      fail('needs-line', `${file} names ${missing.join(', ')}, ${lack}`)
    }
    if (state !== 'done') continue
    for (const need of needs) {
      if (tested.has(need) || (known.has(need) && isDropped(known.get(need)))) continue
      const idle = tests.filter((test) => test.needs.includes(need)).map((test) => test.file)
      const lack =
        idle.length > 0
          ? `the script "test" of its app does not run ${idle.join(', ')}: give it a name that a pattern there catches`
          : `no file in an acceptance/ folder starts with "${need}-"`
      fail('need-untested', `${file} is done and serves ${need}, and ${lack}`)
    }
  }
}

function checkHandoff({ files, read }, fail) {
  if (!files.some((file) => file.startsWith('work/'))) return
  const leads = linksOf(HANDOFF, read(HANDOFF) ?? '').map(({ target }) => leadsTo(HANDOFF, target) ?? '')
  if (leads.some((path) => path === 'work/ROADMAP.md' || /^work\/(?:plans|tickets)\/./.test(path))) return
  fail('handoff-no-link', `${HANDOFF} links no ticket, plan or roadmap: say where to start`)
}

// ---- tests and rules that somebody switched off --------------------------------------

const SWITCH_LINE = String.raw`(^|[.{,(>])[[:space:]]*(only|skip|todo|runIf|fail|fixme)|eslint-disable|@ts-(ignore|expect-error|nocheck)`
const CALLED = String.raw`(?<![\w.$])(?:describe|it|test|suite|bench)`
// The start of the options of a test, and then the one that is looked for. With a text, alone or after a condition, it
// says why by itself: the test runner prints that text.
const OPTIONS = String.raw`\{(?:[^{}]*,)?\s*`
const OPTION = String.raw`(only|skip|todo)\s*:(?!(?:[^,]*(?:&&|\?))?\s*'\w)`
const TEST_SWITCH = new RegExp(
  String.raw`${CALLED}(?:\.\w+)*\.(only|skipIf|skip|runIf|todo|fails|failing|fixme)\s*[(.\`<]|${CALLED}(?:\.\w+)*\(.*,\s*${OPTIONS}${OPTION}(?!\s*(?:false\b|\d))`,
)
// In a test file also the options on a line of their own, and a test that skips itself. There the value must be true or a
// condition: with a number or a name the same word belongs to other code, such as a page of rows.
const TEST_FILE = /\.(?:test|spec)\.\w+$|(?:^|\/)(?:tests?|acceptance|e2e)\//
const SWITCH_INSIDE = new RegExp(
  String.raw`^\s*(?:${OPTIONS})?${OPTION}(?=\s*(?:true\b|!|process\.|[^,]*(?:[!=]==|&&|\|\|)))|(?<![\w$.])(?:(?:t|ctx|context|this)\.)?(skip|todo)\s*\((?!(?:[^)]*,)?\s*'\w)|\.(skip|todo)\s*\(\s*\)`,
)
// Texts are emptied before the line is read: the name of a test may hold "//". One with words in it becomes 'text'.
const TEXT = /(['"`])(?:\\.|(?!\1).)*\1/g
const withoutTexts = (line) => line.replace(TEXT, (text) => (/[\p{L}\d]/u.test(text) ? "'text'" : "''"))
const RULE_SWITCH = /(?:\/\/|\/\*+|<!--|^)\s*(?:eslint-disable\b[\w-]*|@ts-(?:ignore|expect-error|nocheck)\b)/

async function checkSwitches({ git, files }, fail) {
  const known = new Set(files)
  for (const { file, line, text: written } of await grep(git, SWITCH_LINE)) {
    if (
      !known.has(file) ||
      !CODE.test(file) ||
      file.startsWith('scripts/') ||
      /(?:^|[/.])gen(?:erated)?[/.]/.test(file)
    )
      continue
    const text = withoutTexts(written)
    const comment = /^\s*(?:\/\/|\*|\/\*)/.test(text)
    const test = comment ? null : (TEST_SWITCH.exec(text) ?? (TEST_FILE.test(file) ? SWITCH_INSIDE.exec(text) : null))
    if ((test?.[1] ?? test?.[2]) === 'only') {
      fail('switched-off', `${file}:${line}: ".only" leaves the other tests out: remove it`)
      continue
    }
    const found = test ?? RULE_SWITCH.exec(text)
    if (!found || /(?:--|\/\/)\s*[^\s*/>-]/.test(text.slice(found.index + found[0].length))) continue
    fail('switched-off', `${file}:${line}: say why on the same line, after "--" or "//", or as the text of skip`)
  }
}

// ---- the whole check -----------------------------------------------------------------

async function check(project, say) {
  const { files, read } = project
  const works = workFiles(files, read)
  const branch = await ask(project.git, ['symbolic-ref', '--quiet', '--short', 'HEAD'])
  checkForms(project, works, say.fail)
  checkPlaces(files, say.fail)
  checkDone(works, say.fail)
  const wasDone = await againstMain(project, works, branch, say)
  checkBranches(works, branch, say.fail)
  checkDocsNamed(works, files, say.fail)
  checkNeeds(project, works, wasDone, say.fail)
  await checkSwitches(project, say.fail)
  checkHandoff(project, say.fail)
  for (const [folder, digits] of [
    ['work/plans/', 2],
    ['work/tickets/', 3],
  ]) {
    for (const text of nameProblems(
      files.filter((file) => file.startsWith(folder)),
      digits,
    ))
      say.fail('name', text)
  }
  const plans = works.filter(({ kind }) => kind === 'plan').length
  return `${plural(plans, 'plan')}, ${plural(works.length - plans, 'ticket')}`
}

export const main = (options = {}) => runCheck('work', USAGE, check, options)

if (import.meta.main) process.exitCode = await main()
