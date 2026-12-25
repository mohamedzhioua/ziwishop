// Two settings that nothing else tests: what Claude Code asks about before it runs a command, and the lint rule of both
// fronts that refuses a sentence written straight into a page. They are read and run as they are, not copied here.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { text } from 'node:stream/consumers'
import { describe, test } from 'node:test'

const ROOT = join(import.meta.dirname, '..', '..')

// A rule such as `Bash(pnpm add *)`, read as Anthropic's page on permissions says it: `*` is any text, and when the one `*`
// of a rule stands at its end after a space, the command without anything behind it counts too.
function matcher(rule) {
  const any = rule
    .split('*')
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
    .join('.*')
  const bare = rule.split('*').length === 2 && rule.endsWith(' *')
  return new RegExp(`^${bare ? any.replace(/ \.\*$/, '(?: .*)?') : any}$`, 's')
}

const ASKED = [
  'git push',
  'git push origin main',
  'gh pr merge 12 --merge',
  ...['add zod', 'install', 'install zod', 'i', 'i zod', 'remove zod', 'rm zod', 'uninstall zod', 'un zod'].map(
    (words) => `pnpm ${words}`,
  ),
  ...['update', 'update zod', 'up', 'up zod', 'upgrade', 'upgrade zod'].map((words) => `pnpm ${words}`),
  ...['add zod', 'install', 'install zod', 'i', 'i zod', 'remove zod', 'rm zod', 'uninstall zod', 'un zod'].map(
    (words) => `pnpm --filter @ziwishop/api ${words}`,
  ),
  ...['update', 'update zod', 'up', 'up zod', 'upgrade', 'upgrade zod'].map((words) => `pnpm -C apps/api ${words}`),
  ...['install', 'install zod', 'i zod', 'add zod', 'uninstall zod', 'update'].map((words) => `npm ${words}`),
]
const NOT_ASKED = [
  'pnpm verify',
  'pnpm --version',
  'pnpm run build',
  'pnpm run unused',
  'pnpm run audit:prod',
  'pnpm run agents:sync',
  'pnpm --filter @ziwishop/api run test',
  'pnpm --filter @ziwishop/admin run dev',
  'pnpm exec prettier --write .',
  'pnpm why zod',
  'pnpm list',
  'git status --short',
  'git fetch',
  'gh pr view 12',
  'gh run list --branch main',
]

describe('the settings', { concurrency: 3 }, () => {
  test('every way to add, remove or update a package asks first, and so does a merge', () => {
    const { ask } = JSON.parse(readFileSync(join(ROOT, '.claude', 'settings.json'), 'utf8')).permissions
    for (const shell of ['Bash', 'PowerShell']) {
      const rules = ask
        .map((rule) => new RegExp(`^${shell}\\((.*)\\)$`, 's').exec(rule)?.[1])
        .filter(Boolean)
        .map(matcher)
      const asks = (command) => rules.some((rule) => rule.test(command))
      assert.deepEqual(
        ASKED.filter((command) => !asks(command)),
        [],
        `${shell} runs these without asking`,
      )
      assert.deepEqual(NOT_ASKED.filter(asks), [], `${shell} asks about these for nothing`)
    }
  })

  // Lines 4 to 6 hold a sentence. The name of the shop, numbers and signs may stand in a page.
  const PAGE = `export function HomePage() {
  return (
    <>
      <p>Free delivery today</p>
      <p>ZIWI shop</p>
      <p>قميص</p>
      <p>© ZIWI</p>
      <p>· 12 ·</p>
    </>
  )
}
`
  // The name is one of a page that exists: the typed rules of the admin refuse any other. Started from its command line,
  // the typed linter reads that page from the disk and passes over the text it is given; the variable switches that off.
  for (const [app, page] of [
    ['storefront', 'src/components/site-footer.tsx'],
    ['admin', 'src/app/HomePage.tsx'],
  ]) {
    test(`a sentence straight in a page is refused in both fronts: ${app}`, async () => {
      const cwd = join(ROOT, 'apps', app)
      const eslint = join(cwd, 'node_modules', 'eslint', 'bin', 'eslint.js')
      const args = [eslint, '--stdin', '--stdin-filename', page, '--format', 'json']
      const env = { ...process.env, TSESTREE_SINGLE_RUN: 'false' }
      const run = spawn(process.execPath, args, { cwd, env, windowsHide: true })
      run.stdin.end(PAGE)
      const [out, faults] = await Promise.all([text(run.stdout), text(run.stderr)])
      assert.match(out, /^\[/, faults)
      const found = JSON.parse(out)[0].messages
      assert.deepEqual(
        found.map(({ line, ruleId }) => [line, ruleId]),
        [4, 5, 6].map((line) => [line, 'no-restricted-syntax']),
      )
      assert.match(found[0].message, /three message files/)
    })
  }
})
