// `pnpm run map`: what the two generated pages say, and when they are written.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { MAP, INDEX } from '../map.mjs'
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

  test('it writes only what changed, and --stage adds both pages to the commit', async (t) => {
    const work = await repository(t)
    assert.deepEqual((await work.map()).lines, ['map: ok (5 parts, 3 work files)'])
    work.edit('apps/web/README.md', 'Shows the shop.', 'Shows every shop.')
    assert.deepEqual((await work.map('--stage')).lines, [`map: wrote ${MAP}`, 'map: ok (5 parts, 3 work files)'])
    assert.equal(work.git('diff', '--cached', '--name-only').trim(), MAP)
    assert.equal((await work.map('--all')).code, 2)
  })
})
