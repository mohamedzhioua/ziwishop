// `pnpm run docs:check`: each rule is broken once in a small true repository, and the check names that one thing.
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, test } from 'node:test'
import { main } from '../check-docs.mjs'
import { repository } from './repository.mjs'

const lines = (n) => 'A line.\n'.repeat(n)
const ORDER = 'apps/api/src/modules/order/order.ts'
const STOCK = 'apps/api/src/modules/stock/stock.ts'

const RED = [
  [
    'a link that leads nowhere',
    'dead-link',
    'docs/CONTEXT.md:4 leads to gone.md',
    (r) => r.add('docs/CONTEXT.md', '[x](gone.md)\n'),
  ],
  [
    'a dead link in a plan that waits',
    'dead-link',
    '01-first.md',
    (r) => r.add('work/plans/active/01-first.md', '\n[x](../gone.md)\n'),
  ],
  [
    'a dead link in the page of a part',
    'dead-link',
    'apps/web/README.md',
    (r) => r.add('apps/web/README.md', '\n[x](gone.md)\n'),
  ],
  [
    'the name of a file that is not there',
    'dead-name',
    'names docs/gone.md',
    (r) => r.add('AGENTS.md', '\nSee `docs/gone.md`.\n'),
  ],
  [
    'a script that is not there',
    'dead-name',
    'names pnpm run gone',
    (r) => r.add('AGENTS.md', '\nRun `pnpm run gone`.\n'),
  ],
  [
    'a script that this app does not have',
    'dead-name',
    '--filter @small/api run gone',
    (r) => r.add('AGENTS.md', '\nRun `pnpm --filter @small/api run gone`.\n'),
  ],
  [
    'a page that the index does not name',
    'not-in-index',
    'docs/new.md',
    (r) => r.put('docs/new.md', '# New\n\nText.\n'),
  ],
  [
    'a folder that the index does not name',
    'not-in-index',
    'docs/how-to/',
    (r) => r.put('docs/how-to/a.md', '# New\n\nText.\n'),
  ],
  [
    'a page that says nothing',
    'empty-page',
    'docs/CONTEXT.md',
    (r) => r.put('docs/CONTEXT.md', '# Words\n\n*Write here.*\n'),
  ],
  ['a part without a page', 'part-readme', 'apps/web/: no README.md', (r) => r.drop('apps/web/README.md')],
  [
    'a page of a part without one of its headings',
    'part-readme',
    'no heading "Check"',
    (r) => r.edit('apps/web/README.md', '## Check', '## Checks'),
  ],
  [
    'a page of a part without a purpose',
    'part-readme',
    '"## Purpose" is empty',
    (r) => r.edit('apps/web/README.md', 'Shows the shop.', '*One sentence.*'),
  ],
  [
    'an import of a file that the other part does not offer',
    'front-door',
    `${ORDER}:1 uses apps/api/src/modules/stock/table.ts`,
    (r) => r.put(ORDER, "import { table } from '../stock/table.js'\n\nexport const order = table\n"),
  ],
  [
    'two parts that use each other',
    'circle',
    '->',
    (r) => r.add(STOCK, "import { order } from '../order/order.js'\n\nexport const back = () => order\n"),
  ],
  ['a guide over 200 lines', 'too-long', 'AGENTS.md: 203 lines, limit 200', (r) => r.add('AGENTS.md', lines(200))],
  [
    'a handoff over 60 lines',
    'too-long',
    'work/HANDOFF.md: 63 lines, limit 60',
    (r) => r.add('work/HANDOFF.md', lines(60)),
  ],
  [
    'the words over 300 lines',
    'too-long',
    'docs/CONTEXT.md: 303 lines, limit 300',
    (r) => r.add('docs/CONTEXT.md', lines(300)),
  ],
  [
    'a ticket over 100 lines',
    'too-long',
    '001-small.md: 111 lines, limit 100',
    (r) => r.add('work/tickets/backlog/001-small.md', lines(100)),
  ],
  [
    'a page that is too heavy',
    'too-long',
    'KiB, limit 24 KiB',
    (r) => r.add('work/README.md', `${'word '.repeat(6000)}\n`),
  ],
  [
    'a decision without a number',
    'name',
    'docs/decisions/new.md: call it NNNN-',
    (r) => r.put('docs/decisions/new.md', '# New\n'),
  ],
  [
    'two decisions with one number',
    'name',
    'share a number',
    (r) => r.put('docs/decisions/0001-another.md', '# 0001\n'),
  ],
  [
    'two needs with one number',
    'need-twice',
    'both hold S1',
    (r) => r.edit('docs/requirements.md', '| D1 |', '| S1 |'),
  ],
  [
    'a need that an owner decision changed and that does not say so',
    'need-not-updated',
    'S2 in docs/requirements.md does not name "owner decision 0001"',
    (r) => r.edit('docs/requirements.md', ' (owner decision 0001)', ''),
  ],
  [
    'a package without a row',
    'version-row',
    'apps/api/package.json has zod at 4.6.7, and in docs/reference/versions.md it has no row',
    (r) => r.edit('docs/reference/versions.md', '| zod | 4.6.7 |\n', ''),
  ],
  [
    'a package whose row has another version',
    'version-row',
    'its row says 4.6.0',
    (r) => r.edit('docs/reference/versions.md', '4.6.7', '4.6.0'),
  ],
]

describe('docs:check', { concurrency: 4 }, () => {
  test('a true repository passes, and says how much was read', async (t) => {
    const result = await (await repository(t)).docs()
    assert.deepEqual(result.lines, ['docs: ok (17 pages, 5 parts)'])
    assert.equal(result.code, 0)
  })

  for (const [what, code, says, change] of RED) {
    test(`red: ${what}`, async (t) => {
      const work = await repository(t)
      change(work)
      const { fails, code: exit } = await work.docs()
      assert.deepEqual(
        fails.map((line) => line.split(':')[0]),
        [code],
        fails.join('\n'),
      )
      assert.ok(fails[0].includes(says), fails[0])
      assert.equal(exit, 1)
    })
  }

  test('a generated page that is old: a note before the commit, red after it', async (t) => {
    const work = await repository(t)
    work.edit('apps/web/README.md', 'Shows the shop.', 'Shows every shop.')
    const before = await work.docs()
    assert.deepEqual(before.fails, [])
    assert.match(before.notes.join(), /docs\/CODEBASE_MAP\.md is not what the script writes now/)
    work.commit()
    assert.match((await work.docs()).fails.join(), /^stale: docs\/CODEBASE_MAP\.md .* run "pnpm run map"/)
    await work.map('--stage')
    work.commit()
    assert.equal((await work.docs()).code, 0)
  })

  test("what a maker's tool writes, a line of limits, a sample and a quote are not read as names", async (t) => {
    const work = await repository(t)
    work.add('AGENTS.md', '\n<!-- BEGIN:tool -->\nRead `docs/gone.md` and [x](gone.md).\n<!-- END:tool -->\n')
    work.add(
      'AGENTS.md',
      '\n- Never write `docs/secret.md`,\n  nor `docs/other.md`.\n- Copy `docs/decisions/NNNN-words.md`.\n',
    )
    work.add('work/plans/active/01-first.md', '\n> See [this](gone.md).\n')
    assert.deepEqual((await work.docs()).fails, [])
  })

  test('types, tests and the door of a package may cross a border', async (t) => {
    const work = await repository(t)
    work.put(
      'apps/api/src/modules/order/order.test.ts',
      "import { table } from '../stock/table.js'\n\nexport const x = table\n",
    )
    work.add('packages/client/src/index.ts', "export { hidden } from './hidden.js'\n")
    work.put('packages/client/src/hidden.ts', 'export const hidden = 1\n')
    assert.deepEqual((await work.docs()).fails, [])
    work.add('apps/web/src/page.ts', "export { hidden } from '../../../packages/client/src/hidden.js'\n")
    assert.match(
      (await work.docs()).fails.join(),
      /^front-door: apps\/web\/src\/page\.ts:4 uses packages\/client\/src\/hidden\.ts/,
    )
  })

  test('a note, not a stop: a page near its limit, and code that no part covers', async (t) => {
    const work = await repository(t)
    work.add('AGENTS.md', lines(180))
    for (const name of ['a', 'b', 'c']) work.put(`tools/${name}.ts`, 'export {}\n')
    const { fails, notes } = await work.docs()
    assert.deepEqual(fails, [])
    assert.ok(notes.includes('AGENTS.md has 183 of 200 lines'))
    assert.match(notes.join(), /no part covers the code in tools\/ \(3 files\)/)
  })

  test('an argument is refused, and a folder without git is red', async (t) => {
    const work = await repository(t)
    assert.equal((await work.docs('--fix')).code, 2)
    const bare = mkdtempSync(join(tmpdir(), 'ziwi-no-git-'))
    t.after(() => rmSync(bare, { recursive: true, force: true }))
    const said = []
    assert.equal(await main({ argv: [], root: bare, log: (line) => said.push(line) }), 1)
    assert.match(said[0], /git-failed/)
  })
})
