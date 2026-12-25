#!/usr/bin/env node
// The commit hook runs this as part of `pnpm run staged`: it takes the staged files from git and checks them for style,
// for the rules of the docs' text, and for secrets. The checks read the working copy, so a staged file that was changed
// again is refused: what they read would not be what is committed. A staged `.env` file is refused by its name.
//
// `--tracked` (the `secrets` stage) runs the secret scan alone, over every file git tracks. The files go to each tool in
// batches that keep a command line under the Windows limit. It comes from the zhioua-os starter base.
import { isSecretEnvName } from './guard.mjs'
import { capture, pnpmCommand, run } from './verify.mjs'

export const USAGE = 'usage: node scripts/staged.mjs [--tracked]'
// Under the Windows limit of 8191 characters, with room for what a tool's launcher adds.
const BUDGET = 6000
const STAGED = ['diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z']
const CHANGED = ['diff', '--name-only', '--no-renames', '-z']
const TRACKED = ['ls-files', '-z']

// `--` ends the options, so a file named like one stays a file. secretlint takes each name as written, not as a pattern
// (--no-glob), and reads a file that .gitignore lists too (--no-gitignore): it is being committed.
const CHECKS = [
  { name: 'prettier', args: ['prettier', '--check', '--ignore-unknown', '--'], test: () => true },
  { name: 'markdownlint', args: ['markdownlint-cli2', '--no-globs', '--'], test: (file) => file.endsWith('.md') },
  { name: 'secretlint', args: ['secretlint', '--no-gitignore', '--no-glob', '--'], test: () => true },
]

const listOf = (output) => output.split('\0').filter((file) => file !== '')
// Each argument counts with its quotes and the space before it.
const size = (arg) => arg.length + 3

// Splits `files` into batches whose command line (`prefix` and the batch) stays within `budget`.
export function batches(prefix, files, budget = BUDGET) {
  const base = prefix.reduce((total, arg) => total + size(arg), 0)
  const out = []
  let length = budget + 1
  for (const file of files) {
    if (length + size(file) > budget) {
      out.push([])
      length = base
    }
    out.at(-1).push(file)
    length += size(file)
  }
  return out
}

export async function main({
  argv = process.argv.slice(2),
  env = process.env,
  exec = run,
  git = (args) => capture('git', args),
  log = console.error,
} = {}) {
  const tracked = argv[0] === '--tracked'
  const pnpm = pnpmCommand(env)
  if (argv.length > (tracked ? 1 : 0) || !pnpm) {
    log(pnpm ? USAGE : 'staged: run this through pnpm (npm_execpath is not set)')
    return 2
  }
  let files
  let changed = []
  try {
    files = listOf(await git(tracked ? TRACKED : STAGED))
    if (!tracked) changed = listOf(await git(CHANGED))
  } catch {
    log('staged: FAIL git-failed')
    return 1
  }

  const secret = files.filter(isSecretEnvName)
  for (const file of secret) log(`staged: REFUSED ${tracked ? 'tracked-env' : 'env-file'}: ${file}`)
  const stale = files.filter((file) => changed.includes(file))
  for (const file of stale) log(`staged: REFUSED staged-and-changed: ${file}`)
  if (stale.length > 0) log('staged: stage the change or set it aside, then commit again')

  let failed = secret.length > 0 || stale.length > 0
  const rest = files.filter((file) => !secret.includes(file) && !stale.includes(file))
  for (const check of CHECKS.filter(({ name }) => !tracked || name === 'secretlint')) {
    const prefix = [...pnpm, 'exec', ...check.args]
    for (const batch of batches(prefix, rest.filter(check.test))) {
      const code = await exec(prefix[0], [...prefix.slice(1), ...batch])
      if (code === 0) continue
      failed = true
      log(`staged: FAIL ${check.name}`)
    }
  }
  if (!failed) log(`staged: PASS ${files.length} ${tracked ? 'tracked' : 'staged'} file(s)`)
  return failed ? 1 : 0
}

if (import.meta.main) process.exitCode = await main()
