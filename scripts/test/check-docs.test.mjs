// `pnpm run docs:check`: each rule is broken once in a small true repository, and the check names that one thing.
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, test } from 'node:test'
import { main } from '../check-docs.mjs'
import { repository } from './repository.mjs'

const lines = (n) => 'A line.\n'.repeat(n)
const ORDER = 'apps/api/src/modules/order/order.ts'
const STOCK = 'apps/api/src/modules/stock/stock.ts'
const C4 = 'docs/architecture/c4-model.md'
const API_PAGE = 'docs/architecture/backend-design.md'
const DATA_PAGE = 'docs/architecture/data-model.md'
// The pages that every project has from its first day, beside at least one in docs/conventions/.
const FIRST_DAY = [
  ...['README.md', 'AGENTS.md', 'CLAUDE.md', 'GLOSSARY.md'],
  ...['docs/README.md', 'docs/requirements.md', 'docs/open-questions.md', 'docs/devops-ci-note.md'],
  ...['docs/adr/README.md', 'docs/adr/_template.md', C4, API_PAGE],
  ...['docs/how-to/release.md', 'docs/how-to/grow.md'],
  ...['docs/reference/docs-sources.md', 'docs/templates/part-readme.md'],
  ...['work/README.md', 'work/HANDOFF.md', 'work/ROADMAP.md', 'work/plans/_template.md', 'work/tickets/_template.md'],
]

const RED = [
  [
    'a link that leads nowhere',
    'dead-link',
    'GLOSSARY.md:4 leads to gone.md',
    (r) => r.add('GLOSSARY.md', '[x](gone.md)\n'),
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
    'docs/design/',
    (r) => r.put('docs/design/a.md', '# New\n\nText.\n'),
  ],
  ['a page that says nothing', 'empty-page', 'GLOSSARY.md', (r) => r.put('GLOSSARY.md', '# Words\n\n_Write here._\n')],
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
  ['a guide over 120 lines', 'too-long', 'AGENTS.md: 123 lines, limit 120', (r) => r.add('AGENTS.md', lines(120))],
  [
    'a handoff over 60 lines',
    'too-long',
    'work/HANDOFF.md: 63 lines, limit 60',
    (r) => r.add('work/HANDOFF.md', lines(60)),
  ],
  [
    'the words over 300 lines',
    'too-long',
    'GLOSSARY.md: 303 lines, limit 300',
    (r) => r.add('GLOSSARY.md', lines(300)),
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
  ['a decision without a number', 'name', 'docs/adr/new.md: call it NNNN-', (r) => r.put('docs/adr/new.md', '# New\n')],
  ['two decisions with one number', 'name', 'share a number', (r) => r.put('docs/adr/0001-another.md', '# 0001\n')],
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
    'apps/api/package.json has zod at 4.6.7, and in docs/reference/docs-sources.md it has no row',
    (r) => r.edit('docs/reference/docs-sources.md', '| zod | 4.6.7 |\n', ''),
  ],
  [
    'a package whose row has another version',
    'version-row',
    'its row says 4.6.0',
    (r) => r.edit('docs/reference/docs-sources.md', '4.6.7', '4.6.0'),
  ],
]

describe('docs:check', { concurrency: 4 }, () => {
  test('a true repository passes, and says how much was read', async (t) => {
    const result = await (await repository(t)).docs()
    assert.deepEqual(result.lines, ['docs: ok (24 pages, 5 parts)'])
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
      '\n- Never write `docs/secret.md`,\n  nor `docs/other.md`.\n- Copy `docs/adr/NNNN-words.md`.\n',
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
    work.add('AGENTS.md', lines(110))
    for (const name of ['a', 'b', 'c']) work.put(`tools/${name}.ts`, 'export {}\n')
    const { fails, notes } = await work.docs()
    assert.deepEqual(fails, [])
    assert.ok(notes.includes('AGENTS.md has 113 of 120 lines'))
    assert.match(notes.join(), /no part covers the code in tools\/ \(3 files\)/)
  })

  test('a page of the first day may not be missing', async (t) => {
    const work = await repository(t)
    work.drop('docs/adr/_template.md')
    const one = (await work.docs()).fails
    assert.equal(one.length, 1, one.join('\n') || 'nothing is missed')
    assert.match(one[0], /^page-missing: docs\/adr\/_template\.md is not there/)

    for (const page of FIRST_DAY) if (page !== 'docs/adr/_template.md') work.drop(page)
    work.drop('docs/conventions/code.md')
    const missed = (await work.docs()).fails.filter((line) => line.startsWith('page-missing: '))
    assert.deepEqual(missed.map((line) => line.split(' ')[1]).sort(), [...FIRST_DAY, 'docs/conventions/'].sort())
  })

  test('a name behind a link that git ignores is fine, and so are the names asked with it', async (t) => {
    const work = await repository(t)
    // As pnpm does it: the package lies in one place, and the app has a link to it. On Linux git gives no answer about a
    // path that leads through a link, and none about the others in the same question.
    mkdirSync(join(work.root, 'node_modules/.pnpm/next/docs'), { recursive: true })
    mkdirSync(join(work.root, 'apps/web/node_modules'), { recursive: true })
    symlinkSync(join(work.root, 'node_modules/.pnpm/next'), join(work.root, 'apps/web/node_modules/next'), 'junction')
    work.add('AGENTS.md', '\nRead `apps/web/node_modules/next/docs/`. The build is in `apps/web/dist`.\n')
    assert.deepEqual((await work.docs()).fails, [])

    work.add('AGENTS.md', '\nSee `apps/web/gone.ts`.\n')
    const { fails } = await work.docs()
    assert.equal(fails.length, 1, fails.join('\n'))
    assert.match(fails[0], /^dead-name: .* names apps\/web\/gone\.ts/)
  })

  test('a program, a package or a module that its page leaves out is refused', async (t) => {
    const work = await repository(t)
    for (const [page, from, to, dir] of [
      [C4, '`apps/web`', 'The shop', 'apps/web/'],
      // The address of a file in it is not its name, and neither is the name of another one that begins with it.
      [C4, '`apps/web`', '`apps/web/src/page.ts` and [the shop](../../apps/web/README.md)', 'apps/web/'],
      [C4, '`packages/client`', '`packages/client-tests`', 'packages/client/'],
      [API_PAGE, '`order`', '`Order`', 'apps/api/src/modules/order/'],
      [API_PAGE, '`order`', 'order', 'apps/api/src/modules/order/'],
    ]) {
      const before = work.read(page)
      work.edit(page, from, to)
      // `packages/client-tests` is no folder here: the line about that name is another rule's.
      const fails = (await work.docs()).fails.filter((line) => !line.startsWith('dead-name: '))
      assert.equal(fails.length, 1, `${dir} is not on ${page}, and the check says: ${fails.join('\n') || 'nothing'}`)
      assert.ok(fails[0].startsWith(`left-out: ${dir} is not named in ${page}: `), fails[0])
      work.put(page, before)
    }
    // Each of the forms that a page has for it: the words of a link, a folder with its slash, a picture.
    for (const form of [
      '[apps/web](../../apps/web/README.md)',
      '`apps/web/`',
      '\n```mermaid\nweb[Shop<br/>apps/web]\n```\n',
    ]) {
      const before = work.read(C4)
      work.edit(C4, '`apps/web`', form)
      assert.deepEqual((await work.docs()).fails, [], form)
      work.put(C4, before)
    }
  })

  test('a table that the data page leaves out is refused', async (t) => {
    const work = await repository(t)
    const schema = 'apps/api/prisma/schema.prisma'
    work.put(
      schema,
      'model Product {\n  id String @id\n}\n\nmodel ProductText {\n  id String @id\n}\n\nenum State {\n  OPEN\n}\n',
    )
    const said = async () => (await work.docs()).fails
    const line = (table) => `left-out: the table ${table} of ${schema} is not named in ${DATA_PAGE}: `
    const none = await said()
    assert.equal(none.length, 2, `without the page: ${none.join('\n') || 'nothing'}`)
    assert.ok(none[0].startsWith(line('Product')) && none[1].startsWith(line('ProductText')), none.join('\n'))

    work.put(DATA_PAGE, '# Data\n\n- `Product`: what is sold. A ProductText holds its words.\n')
    const one = await said()
    assert.equal(one.length, 1, one.join('\n'))
    assert.ok(one[0].startsWith(line('ProductText')), one[0])

    work.add(DATA_PAGE, '- `ProductText`: its words in one language.\n')
    assert.deepEqual(await said(), [])
  })

  test('a guide over 120 lines, a guide of an app over 60 and a record over 40 are refused', async (t) => {
    const work = await repository(t)
    for (const [page, most] of [
      ['AGENTS.md', 120],
      ['apps/web/AGENTS.md', 60],
      ['docs/adr/0001-one-repository.md', 40],
    ]) {
      work.put(page, `# Text\n${lines(most - 1)}`)
      assert.deepEqual((await work.docs()).fails, [], `${page} with ${most} lines`)
      work.add(page, 'One more.\n')
      const { fails } = await work.docs()
      assert.equal(fails.length, 1, `${page} with ${most + 1} lines: ${fails.join('\n') || 'nothing is refused'}`)
      assert.ok(fails[0].startsWith(`too-long: ${page}: ${most + 1} lines, limit ${most}: `), fails[0])
      work.put(page, '# Text\n')
    }
    // What a maker's tool writes into the guide of an app does not count, and the list of the records is no record. No note
    // either on a record that is full: nobody writes it again.
    work.put('apps/web/AGENTS.md', `# Text\n\n<!-- BEGIN:tool -->\n${lines(80)}<!-- END:tool -->\n`)
    work.put('docs/adr/README.md', `# Records\n${lines(80)}`)
    work.put('docs/adr/0001-one-repository.md', `# Text\n${lines(39)}`)
    const { fails, notes } = await work.docs()
    assert.deepEqual(fails, [])
    assert.deepEqual(notes, [])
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
