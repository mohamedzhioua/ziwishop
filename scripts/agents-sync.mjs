#!/usr/bin/env node
// A skill is written once, in .agents/skills/, where Codex reads it; Claude Code reads .claude/skills/, which is a copy.
// `pnpm run agents:sync` writes that copy, then looks; with `--check` (part of the stage docs:check) it only looks. It does
// so for the repository and for each app or package that holds something for agents. It deletes nothing, ever, and follows
// no link. It comes from the zhioua-os starter base. Each problem is one line:
//   claude-md-missing, claude-md-link  CLAUDE.md is absent, or is a link
//   claude-md-first-line               its first line is not exactly @AGENTS.md: Claude Code then reads no guide
//   import-backslash                   a word in CLAUDE.md or AGENTS.md that starts with @ has a backslash: write /
//   agents-md-missing, agents-md-link  AGENTS.md is absent, or is a link
//   skill-link                         a link in one of the two folders: put a real file or folder in its place
//   skill-missing, skill-differs       the copy lacks a file, or has another one: run `pnpm run agents:sync`
//   skill-extra                        a file that only the copy of a skill has: move it to the source, or delete it
//   skill-orphan                       a skill that only the copy has: move it to .agents/skills/, or delete it
import { lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

export const USAGE = 'usage: node scripts/agents-sync.mjs [--check]'
const SOURCE = '.agents/skills'
const COPY = '.claude/skills'
const FS = { lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync }
// The folders that hold apps and packages, and what makes one of them a place of its own.
const HOLDERS = ['apps', 'packages']
const SIGNS = ['AGENTS.md', 'CLAUDE.md', '.agents', '.claude']

// What lies at a path, a link taken as the link itself: 'none', 'link', 'folder' or 'file'.
function kindOf(path, fs) {
  const stat = fs.lstatSync(path, { throwIfNoEntry: false })
  if (!stat) return 'none'
  if (stat.isSymbolicLink()) return 'link'
  return stat.isDirectory() ? 'folder' : 'file'
}

// The places to look at: '' for the repository itself, then each app or package with one of the signs.
function placesIn(root, fs) {
  const has = (dir) => SIGNS.some((sign) => kindOf(resolve(root, dir, sign), fs) !== 'none')
  const inside = HOLDERS.filter((top) => kindOf(resolve(root, top), fs) === 'folder').flatMap((top) =>
    fs
      .readdirSync(resolve(root, top))
      .sort()
      .map((name) => `${top}/${name}`),
  )
  return ['', ...inside.filter((dir) => kindOf(resolve(root, dir), fs) === 'folder' && has(dir))]
}

// Everything under `top` that is there: { files, skills, links }. Files and skills by their path from `top`, links by
// their path from the root. A link is not entered, not even one that stands above `top`.
function walk(root, top, fs) {
  const found = { files: [], skills: [], links: [] }
  const look = (path) => {
    const kind = kindOf(resolve(root, path), fs)
    const name = path.slice(top.length + 1)
    if (kind === 'link') found.links.push(path)
    if (kind === 'file') found.files.push(name)
    if (kind !== 'folder') return
    if (name !== '' && !name.includes('/')) found.skills.push(name)
    for (const entry of fs.readdirSync(resolve(root, path)).sort()) look(`${path}/${entry}`)
  }
  look(kindOf(resolve(root, dirname(top)), fs) === 'link' ? dirname(top) : top)
  return found
}

const isIn = (folders, path) => folders.some((folder) => path === folder || path.startsWith(`${folder}/`))

function checkGuides(root, fs, fail) {
  const [claude, agents] = ['CLAUDE.md', 'AGENTS.md'].map((name) => {
    const kind = kindOf(resolve(root, name), fs)
    return { name, kind, text: kind === 'file' ? fs.readFileSync(resolve(root, name), 'utf8') : '' }
  })
  const present = ({ name, kind }, code) => {
    if (kind !== 'file') fail(`${code}-${kind === 'link' ? 'link' : 'missing'}`, name)
    return kind === 'file'
  }
  if (present(claude, 'claude-md') && claude.text.split(/\r?\n/)[0] !== '@AGENTS.md') {
    fail('claude-md-first-line', claude.name)
  }
  for (const { name, text } of [claude, agents]) if (/(?:^|\s)@\S*\\/.test(text)) fail('import-backslash', name)
  present(agents, 'agents-md')
}

// The source files whose copy is missing or differs: { name, code }. What lies behind a link is left out.
function behind(root, source, copy, fs) {
  return source.files.flatMap((name) => {
    if (isIn(copy.links, `${COPY}/${name}`)) return []
    if (!copy.files.includes(name)) return [{ name, code: 'skill-missing' }]
    const [ours, theirs] = [SOURCE, COPY].map((top) => fs.readFileSync(resolve(root, top, name)))
    return ours.equals(theirs) ? [] : [{ name, code: 'skill-differs' }]
  })
}

function write(root, name, fs, say) {
  const to = `${COPY}/${name}`
  try {
    fs.mkdirSync(dirname(resolve(root, to)), { recursive: true })
    fs.writeFileSync(resolve(root, to), fs.readFileSync(resolve(root, SOURCE, name)))
    say('wrote', to)
  } catch (error) {
    say(`could not write (${error.code ?? error.message})`, to)
  }
}

export function main({
  argv = process.argv.slice(2),
  root = resolve(import.meta.dirname, '..'),
  log = console.log,
  fs = FS,
} = {}) {
  if (argv.length > 1 || (argv.length === 1 && argv[0] !== '--check')) {
    log(USAGE)
    return 2
  }
  let problems = 0
  let skills = 0
  const places = placesIn(root, fs)
  for (const place of places) {
    const at = place === '' ? '' : `${place}/`
    const say = (what, path) => log(`agents: ${what} ${at}${path}`)
    const fail = (code, path) => {
      problems += 1
      say(`FAIL ${code}:`, path)
    }
    skills += checkPlace(resolve(root, place), { writing: argv.length === 0, fs, fail, say })
  }
  const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`
  const good = `ok (${count(skills, 'skill')}, ${count(places.length, 'place')})`
  log(`agents: ${problems > 0 ? `FAILED (${count(problems, 'problem')})` : good}`)
  return problems > 0 ? 1 : 0
}

// One place: its guide, its skills and their copy. Returns how many skills it has.
function checkPlace(root, { writing, fs, fail, say }) {
  const source = walk(root, SOURCE, fs)
  if (writing) {
    for (const { name } of behind(root, source, walk(root, COPY, fs), fs)) write(root, name, fs, say)
  }
  checkGuides(root, fs, fail)
  const copy = walk(root, COPY, fs)
  for (const path of [...source.links, ...copy.links]) fail('skill-link', path)
  for (const { name, code } of behind(root, source, copy, fs)) fail(code, `${COPY}/${name}`)
  // What lies behind a link of the source is not known, so its copy is not called too much.
  const unknown = (name) => isIn(source.links, `${SOURCE}/${name}`)
  const orphans = copy.skills.filter((name) => !source.skills.includes(name) && !unknown(name))
  const extra = copy.files.filter((name) => !source.files.includes(name) && !unknown(name) && !isIn(orphans, name))
  for (const name of extra) fail('skill-extra', `${COPY}/${name}`)
  for (const name of orphans) fail('skill-orphan', `${COPY}/${name}`)
  return source.skills.length
}

if (import.meta.main) process.exitCode = main()
