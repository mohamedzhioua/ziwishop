// The three small runners: `verify` (the stages), `staged` (the commit hook) and `audit:prod`. Every program they would
// start is replaced here by a function that writes down what it was asked.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { classify, main as audit } from '../audit-prod.mjs'
import { batches, main as staged } from '../staged.mjs'
import { main as verify, pathMatcher, pnpmCommand } from '../verify.mjs'

const env = { npm_execpath: '/tools/pnpm.cjs' }
const PNPM = [process.execPath, '/tools/pnpm.cjs']

describe('verify', () => {
  const run = async ({ codes = {}, tracked = '', pkg, ...rest } = {}) => {
    const ran = []
    const lines = []
    const code = await verify({
      argv: [],
      env,
      exec: async (command, args) => {
        assert.deepEqual([command, ...args.slice(0, 2)], [...PNPM, 'run'])
        ran.push(args.at(-1))
        return codes[args.at(-1)] ?? 0
      },
      git: async () => tracked,
      readPackage: () => pkg ?? { stages: ['one', 'two', 'three'], scripts: { one: 'a', two: 'b', three: 'c' } },
      log: (line) => lines.push(line),
      clock: () => 0,
      ...rest,
    })
    return { code, ran, last: lines.at(-1), all: lines.join('\n') }
  }

  test('it runs every stage in order and says so', async () => {
    const result = await run()
    assert.deepEqual(result.ran, ['one', 'two', 'three'])
    assert.equal(result.code, 0)
    assert.equal(result.last, '\nverify: PASS all 3 stages (0.0s)')
  })

  test('it stops at the first stage that fails', async () => {
    const result = await run({ codes: { two: 7 } })
    assert.deepEqual(result.ran, ['one', 'two'])
    assert.equal(result.code, 1)
    assert.equal(result.last, '\nverify: FAIL two (0.0s)')
  })

  test('a stage without a script fails before anything runs, and so does an empty list', async () => {
    const missing = await run({ pkg: { stages: ['one', 'gone'], scripts: { one: 'a', gone: ' ' } } })
    assert.deepEqual([missing.code, missing.ran], [1, []])
    assert.match(missing.all, /script-missing: package\.json has no script gone/)
    assert.equal((await run({ pkg: { stages: [], scripts: {} } })).code, 1)
  })

  test('a tracked .env file fails before anything runs, and .env.example does not', async () => {
    const result = await run({ tracked: 'apps/api/.env.example\0apps/api/.env\0' })
    assert.deepEqual([result.code, result.ran], [1, []])
    assert.match(result.all, /tracked-env: apps\/api\/\.env is tracked/)
    assert.equal((await run({ tracked: 'apps/api/.env.example\0' })).code, 0)
  })

  test('it wants no argument, and pnpm as its starter', async () => {
    assert.equal((await run({ argv: ['--fast'] })).code, 2)
    assert.equal((await run({ env: {} })).code, 2)
    assert.deepEqual(pnpmCommand({ npm_execpath: 'C:\\tools\\pnpm.exe' }), ['C:\\tools\\pnpm.exe'])
  })

  test('a pattern: a star stays inside one folder, a slash at the end takes everything below', () => {
    const hits = (pattern, path) => pathMatcher(pattern)(path)
    assert.ok(hits('tsconfig*.json', 'tsconfig.app.json'))
    assert.ok(!hits('tsconfig*.json', 'apps/tsconfig.json'))
    assert.ok(hits('scripts/test/', 'scripts/test/deep/a.mjs'))
    assert.ok(!hits('a.b', 'aXb'))
  })
})

describe('staged', () => {
  const run = async ({ argv = [], files = [], changed = [], codes = {}, broken = false } = {}) => {
    const ran = []
    const lines = []
    const code = await staged({
      argv,
      env,
      exec: async (command, args) => {
        assert.deepEqual([command, ...args.slice(0, 2)], [...PNPM, 'exec'])
        const [tool, ...rest] = args.slice(2)
        ran.push([tool, rest.slice(rest.indexOf('--') + 1)])
        return codes[tool] ?? 0
      },
      git: async (args) => {
        if (broken) throw new Error('git exited 128')
        const list = args.includes('--cached') || args[0] === 'ls-files' ? files : changed
        return list.map((file) => `${file}\0`).join('')
      },
      log: (line) => lines.push(line),
    })
    return { code, ran, all: lines.join('\n') }
  }

  test('style and secrets for every staged file, the text rules for the pages', async () => {
    const result = await run({ files: ['a.ts', 'docs/b.md'] })
    assert.equal(result.code, 0)
    assert.deepEqual(result.ran, [
      ['prettier', ['a.ts', 'docs/b.md']],
      ['markdownlint-cli2', ['docs/b.md']],
      ['secretlint', ['a.ts', 'docs/b.md']],
    ])
  })

  test('one tool that fails refuses the commit, and the others still run', async () => {
    const result = await run({ files: ['a.ts'], codes: { prettier: 1 } })
    assert.equal(result.code, 1)
    assert.deepEqual(
      result.ran.map(([tool]) => tool),
      ['prettier', 'secretlint'],
    )
    assert.match(result.all, /staged: FAIL prettier/)
  })

  test('a staged .env is refused by its name, and no tool reads it', async () => {
    const result = await run({ files: ['apps/api/.env', 'a.ts'] })
    assert.equal(result.code, 1)
    assert.match(result.all, /REFUSED env-file: apps\/api\/\.env/)
    assert.ok(result.ran.every(([, files]) => !files.includes('apps/api/.env')))
  })

  test('a staged file that was changed again is refused', async () => {
    const result = await run({ files: ['a.ts'], changed: ['a.ts'] })
    assert.equal(result.code, 1)
    assert.match(result.all, /REFUSED staged-and-changed: a\.ts/)
  })

  test('--tracked reads every tracked file for secrets, and nothing else', async () => {
    const result = await run({ argv: ['--tracked'], files: ['a.ts', 'docs/b.md'] })
    assert.deepEqual(result.ran, [['secretlint', ['a.ts', 'docs/b.md']]])
    assert.match(result.all, /PASS 2 tracked file\(s\)/)
    assert.match((await run({ argv: ['--tracked'], files: ['.env'] })).all, /REFUSED tracked-env: \.env/)
  })

  test('git that does not answer is a failure, never a pass', async () => {
    assert.equal((await run({ broken: true })).code, 1)
  })

  test('many files go out in several commands, none lost', () => {
    const files = Array.from({ length: 500 }, (_, i) => `folder/file-${i}.ts`)
    const cut = batches(['pnpm'], files, 1000)
    assert.ok(cut.length > 5)
    assert.deepEqual(cut.flat(), files)
    for (const batch of cut) assert.ok(batch.join('   ').length <= 1000)
  })
})

describe('audit:prod', () => {
  const zero = { info: 0, low: 0, moderate: 0, high: 0, critical: 0 }
  const report = (counts, advisories = {}) =>
    JSON.stringify({ metadata: { vulnerabilities: { ...zero, ...counts } }, advisories })

  test('clean only when every count is zero and nothing is listed', () => {
    assert.deepEqual(classify({ code: 0, stdout: report({}) }), {
      state: 'CLEAN',
      exitCode: 0,
      lines: ['audit:prod CLEAN (info 0, low 0, moderate 0, high 0, critical 0)'],
    })
  })

  test('a known hole is named with its package', () => {
    const one = { 1: { module_name: 'left', severity: 'high', title: 'A hole', url: 'https://example.com/1' } }
    const result = classify({ code: 1, stdout: report({ high: 1 }, one) })
    assert.equal(result.exitCode, 3)
    assert.equal(result.lines[1], '- left high: A hole https://example.com/1')
  })

  test('everything that is no full answer is UNVERIFIED, never clean', () => {
    for (const [why, answer] of Object.entries({
      'no start': { error: 'ENOENT' },
      'too slow': { timedOut: true },
      'another exit': { code: 2, stdout: report({}) },
      silence: { code: 0, stdout: '' },
      'not JSON': { code: 0, stdout: '<html>' },
      'an error of the registry': { code: 1, stdout: '{"error":{"code":"E500"}}' },
      'no counts': { code: 0, stdout: '{"advisories":{}}' },
      'no list': { code: 0, stdout: JSON.stringify({ metadata: { vulnerabilities: zero } }) },
      'zero, and yet a list': { code: 0, stdout: report({}, { 1: {} }) },
      'zero, and yet exit 1': { code: 1, stdout: report({}) },
    })) {
      const result = classify(answer)
      assert.deepEqual([result.state, result.exitCode], ['UNVERIFIED', 2], why)
    }
  })

  test('the exit code is that of the state, and without pnpm nothing is claimed', async () => {
    const lines = []
    const log = (line) => lines.push(line)
    assert.equal(await audit({ env, audit: async () => ({ code: 0, stdout: report({}) }), log }), 0)
    assert.equal(await audit({ env: {}, log }), 2)
    assert.match(lines[1], /UNVERIFIED/)
  })
})
