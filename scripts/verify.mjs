#!/usr/bin/env node
// `pnpm verify`: the one check of this repository. It runs the scripts named under `stages` in package.json, in that
// order, the cheapest first, stops at the first that fails and exits non-zero. Before the first one, a stage without a
// script fails the run, and so does a `.env` file that git tracks (an untracked one is the developer's own).
//
// The other scripts take `run`, `capture`, `pathMatcher` and `pnpmCommand` from here.
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { isSecretEnvName } from './guard.mjs'

export const USAGE = 'usage: pnpm verify'

// A path pattern: a trailing `/` names a folder and everything in it; `*` matches within one path segment.
export function pathMatcher(pattern) {
  if (pattern.endsWith('/')) return (path) => path.startsWith(pattern)
  const source = pattern
    .split('*')
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
    .join('[^/]*')
  const regex = new RegExp(`^${source}$`)
  return (path) => regex.test(path)
}

// Runs a command with stdin closed; resolves its exit code (1 when it cannot start or is killed).
export function run(command, args, options = {}) {
  return new Promise((done) => {
    const child = spawn(command, args, { stdio: ['ignore', 'inherit', 'inherit'], windowsHide: true, ...options })
    child.on('error', () => done(1))
    child.on('close', (code) => done(code ?? 1))
  })
}

// Runs a command with stdin closed; resolves what it printed, rejects on a non-zero exit.
export function capture(command, args, options = {}) {
  return new Promise((done, fail) => {
    const child = spawn(command, args, { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true, ...options })
    let out = ''
    child.stdout.setEncoding('utf8')
    child.stdout.on('data', (chunk) => {
      out += chunk
    })
    child.on('error', fail)
    child.on('close', (code) => {
      if (code === 0) done(out)
      else fail(new Error(`${command} exited ${code}`))
    })
  })
}

// pnpm as it started this script: npm_execpath names its own entry, a script or an executable.
export function pnpmCommand(env) {
  const entry = env.npm_execpath
  if (!entry) return null
  return /\.[cm]?js$/i.test(entry) ? [process.execPath, entry] : [entry]
}

export async function main({
  argv = process.argv.slice(2),
  env = process.env,
  exec = run,
  git = (args) => capture('git', args),
  readPackage = () => JSON.parse(readFileSync('package.json', 'utf8')),
  log = console.log,
  clock = Date.now,
} = {}) {
  const pnpm = pnpmCommand(env)
  if (argv.length > 0 || !pnpm) {
    log(pnpm ? USAGE : `verify: run this as \`pnpm verify\` (npm_execpath is not set)`)
    return 2
  }
  const { stages, scripts = {} } = readPackage()
  if (!Array.isArray(stages) || stages.length === 0) {
    log('verify: FAIL stages-invalid: package.json must list the stages, in the order they run')
    return 1
  }
  const missing = stages.filter((name) => typeof scripts[name] !== 'string' || scripts[name].trim() === '')
  if (missing.length > 0) {
    log(`verify: FAIL script-missing: package.json has no script ${missing.join(', ')}`)
    return 1
  }
  const tracked = (await git(['ls-files', '-z'])).split('\0').filter(isSecretEnvName)
  if (tracked.length > 0) {
    for (const file of tracked) log(`verify: FAIL tracked-env: ${file} is tracked by git`)
    log('verify: take it out with `git rm --cached <file>`, commit that, and change every value it held')
    return 1
  }

  const started = clock()
  const took = (from) => `${((clock() - from) / 1000).toFixed(1)}s`
  for (const name of stages) {
    const at = clock()
    log(`\nverify: ${name} ...`)
    const code = await exec(pnpm[0], [...pnpm.slice(1), 'run', name])
    if (code !== 0) {
      log(`\nverify: FAIL ${name} (${took(at)})`)
      return 1
    }
    log(`verify: PASS ${name} (${took(at)})`)
  }
  log(`\nverify: PASS all ${stages.length} stages (${took(started)})`)
  return 0
}

if (import.meta.main) process.exitCode = await main()
