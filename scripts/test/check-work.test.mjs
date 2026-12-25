// `pnpm run work:check`: each rule is broken once in a small true repository, and the check names that one thing.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { PROOF, plan, repository, ticket } from './repository.mjs'

const FIRST = 'work/plans/active/01-first.md'
const DONE = 'work/plans/done/01-first.md'
const TEST = 'apps/web/test/acceptance/S1-menu.test.mjs'
const CODE = 'apps/web/src/menu.test.ts'
const move = (work, text) => {
  work.drop(FIRST)
  work.put(DONE, text)
  work.edit('work/HANDOFF.md', 'plans/active/01-first.md', 'plans/done/01-first.md')
}
const finished = { approved: 'the owner, 2026-12-24', branch: 'main', items: '- [x] It works. (S1)', proof: PROOF }

const RED = [
  ['a plan without its approval line', 'approved-line', 'this one has 0', (r) => r.edit(FIRST, 'Approved:', 'Agreed:')],
  ['a plan with two approval lines', 'approved-line', 'this one has 2', (r) => r.add(FIRST, '\nApproved: me\n')],
  [
    'a form that is already approved',
    'approved-line',
    'stays empty',
    (r) => r.edit('work/plans/_template.md', 'Approved:', 'Approved: me'),
  ],
  [
    'a plan that was built without approval',
    'not-done',
    'its "Approved:" line is empty',
    (r) => {
      move(r, plan({ ...finished, approved: '' }))
      r.put(TEST, '')
    },
  ],
  [
    'a finished plan without a proof',
    'not-done',
    '"## Proof" is empty',
    (r) => {
      move(r, plan({ ...finished, proof: '' }))
      r.put(TEST, '')
    },
  ],
  [
    'a finished plan with an open item',
    'not-done',
    '1 item is not ticked',
    (r) => {
      move(r, plan({ ...finished, items: '- [x] One.\n- [ ] Two.' }))
      r.put(TEST, '')
    },
  ],
  [
    'a finished plan whose need has no test',
    'need-untested',
    'no file in an acceptance/ folder starts with "S1-"',
    (r) => move(r, plan(finished)),
  ],
  [
    'an approved plan without a branch',
    'no-branch',
    '01-first.md: fill its "Branch:" line',
    (r) => r.edit(FIRST, 'Approved:', 'Approved: the owner'),
  ],
  [
    'a started ticket without a branch',
    'no-branch',
    '002-a.md',
    (r) => r.put('work/tickets/in-progress/002-a.md', ticket()),
  ],
  [
    'a started ticket that names no need',
    'needs-line',
    'names no need',
    (r) => r.put('work/tickets/in-progress/002-a.md', ticket({ needs: '', branch: '002-a' })),
  ],
  [
    'a started ticket with a need that does not exist',
    'needs-line',
    'names S99',
    (r) => r.put('work/tickets/in-progress/002-a.md', ticket({ needs: 'S99', branch: '002-a' })),
  ],
  [
    'a ticket in a folder of another name',
    'misplaced',
    'work/tickets/open/002-a.md is in no folder that says its state',
    (r) => r.put('work/tickets/open/002-a.md', ticket()),
  ],
  [
    'a plan beside the folders',
    'misplaced',
    'move it to work/plans/active/ or work/plans/done/',
    (r) => r.put('work/plans/02-a.md', plan()),
  ],
  ['a ticket without a number', 'name', 'call it NNN-', (r) => r.put('work/tickets/backlog/a.md', ticket())],
  ['two plans with one number', 'name', 'share a number', (r) => r.put('work/plans/active/01-other.md', plan())],
  [
    'a handoff that leads nowhere',
    'handoff-no-link',
    'say where to start',
    (r) => r.put('work/HANDOFF.md', '# Handoff\n\nGo on.\n'),
  ],
  [
    'a test that leaves the others out',
    'switched-off',
    `${CODE}:1: ".only"`,
    (r) => r.put(CODE, "test.only('a', () => {})\n"),
  ],
  [
    'a test that is skipped without a reason',
    'switched-off',
    `${CODE}:1: say why`,
    (r) => r.put(CODE, "it.skip('a', () => {})\n"),
  ],
  [
    'a test that is skipped by an option on a line of its own',
    'switched-off',
    `${CODE}:4: say why`,
    (r) => r.put(CODE, "test(\n  'a',\n  {\n    skip: true,\n  },\n  () => {},\n)\n"),
  ],
  [
    'a test that leaves the others out by an option on a line of its own',
    'switched-off',
    `${CODE}:4: ".only"`,
    (r) => r.put(CODE, "test(\n  'a',\n  {\n    only: true,\n  },\n  () => {},\n)\n"),
  ],
  [
    'a test that is skipped by options on one line of their own',
    'switched-off',
    `${CODE}:3: say why`,
    (r) => r.put(CODE, "test(\n  'a',\n  { timeout: 5000, skip: true },\n  () => {},\n)\n"),
  ],
  [
    'a test that leaves the others out by options on one line of their own',
    'switched-off',
    `${CODE}:3: ".only"`,
    (r) => r.put(CODE, "test(\n  'a',\n  { only: true, timeout: 5000 },\n  () => {},\n)\n"),
  ],
  [
    'a test that is skipped on one kind of computer, without a reason',
    'switched-off',
    `${CODE}:4: say why`,
    (r) => r.put(CODE, "test(\n  'a',\n  {\n    skip: process.platform === 'win32',\n  },\n  () => {},\n)\n"),
  ],
  [
    'a test that is skipped by a variable of the computer, without a reason',
    'switched-off',
    `${CODE}:3: say why`,
    (r) => r.put(CODE, "test(\n  'a',\n  { skip: process.env.CI },\n  () => {},\n)\n"),
  ],
  [
    'a test that skips itself under another name',
    'switched-off',
    `${CODE}:2: say why`,
    (r) => r.put(CODE, "test('a', (testContext) => {\n  testContext.skip()\n})\n"),
  ],
  [
    'a skipped test with the address of a page in its name',
    'switched-off',
    `${CODE}:1: say why`,
    (r) => r.put(CODE, "it.skip('https://shop.example answers', () => {})\n"),
  ],
  [
    'a test that skips itself with an empty reason',
    'switched-off',
    `${CODE}:2: say why`,
    (r) => r.put(CODE, "test('a', (t) => {\n  t.skip('')\n})\n"),
  ],
  [
    'a test that skips itself',
    'switched-off',
    `${CODE}:2: say why`,
    (r) => r.put(CODE, "test('a', (t) => {\n  t.skip()\n})\n"),
  ],
  [
    'a lint rule that is off without a reason',
    'switched-off',
    `${CODE}:1: say why`,
    (r) => r.put(CODE, '// eslint-disable-next-line no-console\nconsole.log(1)\n'),
  ],
  [
    'a type check that is off without a reason',
    'switched-off',
    `${CODE}:1: say why`,
    (r) => r.put(CODE, '// @ts-ignore\nexport {}\n'),
  ],
  [
    'a hook file that changed',
    'needs-approval',
    'lefthook.yml decides what passing means',
    (r) => r.add('lefthook.yml', '# less\n'),
  ],
  [
    'a setting of an app that is gone',
    'needs-approval',
    'apps/api/vitest.config.ts',
    (r) => {
      r.put('apps/api/vitest.config.ts', 'export {}\n')
      r.commit()
      r.drop('apps/api/vitest.config.ts')
    },
  ],
  [
    'a second setting beside the first',
    'needs-approval',
    '.prettierrc.yaml',
    (r) => {
      r.put('apps/web/.prettierrc.yaml', 'semi: true\n')
      r.git('add', '-A')
    },
  ],
  [
    'the settings of Vite, which hold those of its tests, that changed',
    'needs-approval',
    'apps/web/vite.config.ts',
    (r) => {
      r.put('apps/web/vite.config.ts', 'export default {}\n')
      r.commit()
      r.add('apps/web/vite.config.ts', '// less\n')
    },
  ],
  [
    'a second setting of Vite, which it would read in place of the first',
    'needs-approval',
    'apps/web/vite.config.mjs',
    (r) => {
      r.put('apps/web/vite.config.mjs', 'export default {}\n')
      r.git('add', '-A')
    },
  ],
  [
    'settings of the tests beside those that Vite holds',
    'needs-approval',
    'apps/web/vitest.config.ts',
    (r) => {
      r.put('apps/web/vitest.config.ts', 'export default {}\n')
      r.git('add', '-A')
    },
  ],
  [
    'a script of an app that a stage runs, and that does something else',
    'needs-approval',
    'apps/web/package.json: the script "test"',
    (r) => {
      r.edit('package.json', '"lint": "node -e 0"', '"lint": "pnpm -r run test"')
      r.put('apps/web/package.json', '{ "name": "@small/web", "scripts": { "test": "vitest run", "dev": "vite" } }\n')
      r.commit()
      r.put('apps/web/package.json', '{ "name": "@small/web", "scripts": { "test": "node -e 0", "dev": "vite -d" } }\n')
    },
  ],
  [
    'a stage that was taken out',
    'needs-approval',
    'the list "stages"',
    (r) => r.edit('package.json', '"stages": [\n    "lint"\n  ]', '"stages": [\n    "map"\n  ]'),
  ],
  [
    'a stage that does something else',
    'needs-approval',
    'the script "lint"',
    (r) => r.edit('package.json', '"lint": "node -e 0"', '"lint": "node -e 1"'),
  ],
  [
    'a need that says something else',
    'need-changed',
    'S1 does not say what it says on main',
    (r) => r.edit('docs/requirements.md', '| S1 | A menu |', '| S1 | Two menus |'),
  ],
  ['a need that is gone', 'need-changed', 'S1 is gone', (r) => r.edit('docs/requirements.md', '| S1 | A menu |\n', '')],
]

describe('work:check', { concurrency: 4 }, () => {
  test('a true repository passes, and says how much was read', async (t) => {
    const result = await (await repository(t)).work()
    assert.deepEqual(result.lines, ['work: ok (2 plans, 1 ticket)'])
    assert.equal(result.code, 0)
  })

  for (const [what, code, says, change] of RED) {
    test(`red: ${what}`, async (t) => {
      const work = await repository(t)
      change(work)
      const { fails, code: exit } = await work.work()
      assert.deepEqual(
        fails.map((line) => line.split(':')[0]),
        [code],
        fails.join('\n'),
      )
      assert.ok(fails[0].includes(says), fails[0])
      assert.equal(exit, 1)
    })
  }

  test('a plan that is approved, built, tested and proved may be done', async (t) => {
    const work = await repository(t)
    move(work, plan(finished))
    work.put(TEST, '')
    assert.deepEqual((await work.work()).fails, [])
  })

  test('a need that was dropped needs no test', async (t) => {
    const work = await repository(t)
    work.edit('docs/requirements.md', '| S1 | A menu |', '| S1 | Dropped (owner decision 0002). A menu |')
    work.put('docs/client-decisions/0002-no-menu.md', '# 0002\n\n## Changes\n\n- S1: dropped.\n')
    move(work, plan(finished))
    assert.deepEqual((await work.work()).fails, [])
  })

  test('a judge may change when the approved plan of this branch names it, and only then', async (t) => {
    const work = await repository(t)
    work.git('checkout', '-q', '-b', '01-first')
    work.add('lefthook.yml', '# less\n')
    const changes = '- New: `vitest.config.ts`.\n- Changed: `lefthook.yml`, from one hook to two.'
    const put = (values) => work.put(FIRST, plan({ approved: 'the owner', branch: '01-first', changes, ...values }))
    put({})
    const named = await work.work()
    assert.deepEqual(named.fails, [])
    assert.ok(named.notes.includes(`approved since main: ${FIRST}`))
    for (const [why, values] of [
      ['the plan waits', { approved: '' }],
      ['the plan is of another branch', { branch: '02-other' }],
      ['the plan names it as new, not as changed', { changes: '- New: `lefthook.yml`.\n- Changed: none.' }],
    ]) {
      put(values)
      assert.match((await work.work()).fails.join(), /^needs-approval: lefthook\.yml/, why)
    }
  })

  test('a test or a rule may be off with a reason, and a generated file is not read', async (t) => {
    const work = await repository(t)
    work.put(
      CODE,
      "it.skip('a', () => {}) // waits for plan 01\n// eslint-disable-next-line no-console -- a script\nlog(1)\n",
    )
    work.put(
      'apps/web/src/page.test.ts',
      "test(\n  'a',\n  {\n    skip: true, // waits for plan 01\n  },\n  () => {},\n)\n",
    )
    work.put(
      'apps/api/src/said.test.ts',
      "test('a', { skip: 'waits for plan 01' }, () => {})\ntest('b', (t) => {\n  t.skip('waits for plan 01')\n})\n" +
        "test(\n  'c',\n  { skip: process.platform === 'win32' && 'needs Linux' },\n  () => {},\n)\n" +
        "test('d', (t) => {\n  t.skip(process.platform === 'win32', 'needs Linux')\n})\n",
    )
    // The same words in ordinary code, also inside a test: a page of rows, a stream, a fixture.
    const rows =
      "const rows = await list({\n  skip: pageSize,\n  only: 'fr',\n})\nawait list(\n  { where, skip: offset, take: 10 },\n)\nstream.skip(2)\n"
    work.put('apps/api/src/rows.ts', rows)
    work.put('apps/api/src/rows.test.ts', rows)
    work.put('apps/web/src/routes.gen.ts', '/* eslint-disable */\n// @ts-nocheck\n')
    work.put('packages/client/src/generated/a.ts', '/* eslint-disable */\n')
    assert.deepEqual((await work.work()).fails, [])
  })

  test('without the finished foundation on main nothing is compared, and a note says so', async (t) => {
    const work = await repository(t)
    work.drop('work/plans/done/00-foundation.md')
    work.commit()
    work.add('lefthook.yml', '# less\n')
    const { fails, notes } = await work.work()
    assert.deepEqual(fails, [])
    assert.match(notes.join(), /main does not hold the finished foundation yet/)
  })

  test('an argument is refused', async (t) => {
    assert.equal((await (await repository(t)).work('--fix')).code, 2)
  })
})
