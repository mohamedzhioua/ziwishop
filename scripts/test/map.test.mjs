// `pnpm run map`: what the two generated pages say, and when they are written.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, test } from 'node:test'
import { INDEX, MAP, readProject, section, written } from '../map.mjs'
import { PROOF, plan, repository, ticket } from './repository.mjs'

describe('map', { concurrency: 4 }, () => {
  test('the code map: each part with its first sentence, what it uses, and how many files it has', async (t) => {
    const rows = (await repository(t))
      .read(MAP)
      .split('\n')
      .filter((line) => line.startsWith('| ['))
    assert.deepEqual(rows, [
      '| [apps/api/](../apps/api/README.md) | Holds the rules. | stock | 5 |',
      '| [apps/api/src/modules/order/](../apps/api/src/modules/order/README.md) | Keeps the orders. | stock | 2 |',
      '| [apps/api/src/modules/stock/](../apps/api/src/modules/stock/README.md) | Keeps the pieces. | none | 3 |',
      '| [apps/web/](../apps/web/README.md) | Shows the shop. | client | 3 |',
      '| [packages/client/](../packages/client/README.md) | Asks the API. | none | 3 |',
    ])
  })

  test("the makers' skills in an app are not counted as its code", async (t) => {
    const work = await repository(t)
    work.put('apps/web/.agents/skills/a/SKILL.md', '# A\n')
    work.put('apps/web/.claude/skills/a/SKILL.md', '# A\n')
    work.git('add', '-A')
    await work.map()
    assert.match(work.read(MAP), /Shows the shop\. \| client \| 3 \|/)
  })

  test('the work index: the folder is the state, and the approval line parts waiting from being built', async (t) => {
    const work = await repository(t)
    work.put(
      'work/plans/active/02-second.md',
      plan({ title: '02: Second', approved: 'the owner', branch: 'main', needs: 'D1' }),
    )
    work.put('work/tickets/in-progress/002-b.md', ticket({ title: '002: B', branch: '002-b' }))
    work.put('work/tickets/done/003-c.md', ticket({ title: '003: C', needs: 'R1', proof: PROOF }))
    work.put('apps/api/test/acceptance/R1-whole-coins.test.ts', '')
    work.git('add', '-A')
    await work.map()
    const under = (heading) =>
      work
        .read(INDEX)
        .split(`## ${heading}\n\n`)[1]
        .split('\n\n')[0]
        .split('\n')
        .map((line) => line.replace(/^- (?:Plan|Ticket) \[(\d+).*$/, '$1').trim())
        .filter(Boolean)
    assert.deepEqual(under('Waiting for approval'), ['01'])
    assert.deepEqual(under('Being built'), ['02', '002'])
    assert.deepEqual(under('Not started'), ['001'])
    assert.deepEqual(under('Done'), ['00', '003'])
    assert.deepEqual(under('Needs'), [
      '- Built, with a test: R1.',
      '- In a ticket or a plan: S1, D1.',
      '- On the roadmap: none.',
      '- Only in a decision, nothing built or planned: none.',
      '- Named nowhere: S2.',
    ])
  })

  test("a form's own words are not what somebody wrote", () => {
    const form = (name) => readFileSync(new URL(`../../${name}`, import.meta.url), 'utf8')
    for (const [name, heading] of [
      ['work/plans/_template.md', 'Proof'],
      ['work/plans/_template.md', 'Risks'],
      ['work/tickets/_template.md', 'Proof'],
      ['docs/templates/part-readme.md', 'Purpose'],
    ]) {
      const words = section(form(name), heading)
      assert.ok(words?.trim(), `${name} has no "${heading}"`)
      assert.equal(written(words), '', `${name}, "${heading}"`)
    }
    assert.equal(written('*The form as somebody else formats it.*'), '')
    for (const text of ['`pnpm verify` printed _PASS_.', '_One_ and _two_', '- _Both_ are green.', '__Bold__']) {
      assert.equal(written(text), text)
    }
  })

  test('a test of a need counts only when the test command of its app runs it', async (t) => {
    const work = await repository(t)
    const vitest = (settings) =>
      `import { defineConfig } from 'vitest/config'\n\nexport default defineConfig(${settings})\n`
    const inSource = "{\n  test: {\n    environment: 'jsdom',\n    include: ['src/**/*.test.{ts,tsx}'],\n  },\n}"
    // Two lists here are not that of the tests: what Vite bundles, and what the coverage counts.
    const covered =
      "{\n  optimizeDeps: { include: ['test/**/*.ts'] },\n  test: {\n    coverage: { include: ['test/**/*.ts'] },\n    include: ['src/**/*.test.ts'],\n  },\n}"
    const file = (name) => `apps/api/${name}`
    for (const [counts, test, name, settings] of [
      [true, 'node --test "test/**/*.test.mjs"', 'test/acceptance/R1-coins.test.mjs'],
      [true, "node --import ./env.mjs --test './test/**/*.test.mjs' && node -e 0", 'test/acceptance/R1-coins.test.mjs'],
      [false, 'node --test "test/**/*.test.mjs"', 'test/acceptance/R1-coins.test.ts'],
      [false, 'node --test "test/**/*.test.mjs"', 'test/acceptance/R1-coins.md'],
      [false, 'node --test "test/*.test.mjs"', 'test/acceptance/R1-coins.test.mjs'],
      [false, 'node -e 0', 'test/acceptance/R1-coins.test.mjs'],
      [false, undefined, 'test/acceptance/R1-coins.test.mjs'],
      [
        true,
        'vitest run',
        'test/acceptance/R1-coins.test.ts',
        ['vitest.config.ts', "{ test: { include: ['test/**/*.test.ts'] } }"],
      ],
      [true, 'vitest run', 'src/acceptance/R1-coins.test.tsx', ['vite.config.ts', inSource]],
      [false, 'vitest run', 'test/acceptance/R1-coins.test.tsx', ['vite.config.ts', inSource]],
      [false, 'vitest run', 'test/acceptance/R1-coins.test.ts', ['vitest.config.ts', covered]],
      [false, 'node --test "test/**/*.test.mjs"', 'src/acceptance/R1-coins.test.tsx', ['vite.config.ts', inSource]],
    ]) {
      work.put(file('package.json'), JSON.stringify({ name: '@small/api', scripts: { test } }))
      work.put(file(name), '')
      if (settings) work.put(file(settings[0]), vitest(settings[1]))
      work.git('add', '-A')
      await work.map()
      const built = /^- Built, with a test: (.*)\.$/m.exec(work.read(INDEX))[1]
      assert.equal(built, counts ? 'R1' : 'none', `"${test}" and ${name}`)
      for (const gone of [name, settings?.[0]].filter(Boolean)) work.drop(file(gone))
    }
  })

  test('an error waits for the second git, so that nothing still runs in the folder', async () => {
    let running = 0
    const git = async ([first]) => {
      running++
      await new Promise((done) => setTimeout(done, first === 'ls-files' ? 0 : 50))
      running--
      throw new Error('git exited 128')
    }
    await assert.rejects(readProject({ git }), /exited 128/)
    assert.equal(running, 0)
  })

  test('it writes only what changed, and --stage adds both pages to the commit', async (t) => {
    const work = await repository(t)
    assert.deepEqual((await work.map()).lines, ['map: ok (5 parts, 3 work files)'])
    work.edit('apps/web/README.md', 'Shows the shop.', 'Shows every shop.')
    assert.deepEqual((await work.map('--stage')).lines, [`map: wrote ${MAP}`, 'map: ok (5 parts, 3 work files)'])
    assert.equal(work.git('diff', '--cached', '--name-only').trim(), MAP)
    assert.equal((await work.map('--all')).code, 2)
  })
})
