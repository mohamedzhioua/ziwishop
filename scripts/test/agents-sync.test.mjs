// `pnpm run agents:sync` and its `--check`: the guides and the skills of the repository and of each app.
import assert from 'node:assert/strict'
import { existsSync, readFileSync, symlinkSync } from 'node:fs'
import { join } from 'node:path'
import { describe, test } from 'node:test'
import { main } from '../agents-sync.mjs'
import { repository } from './repository.mjs'

const sync = (work, ...argv) => {
  const lines = []
  const code = main({ argv, root: work.root, log: (line) => lines.push(line) })
  return { code, lines, fails: lines.filter((line) => line.startsWith('agents: FAIL ')).map((line) => line.slice(13)) }
}
// A repository with one skill at the root, and one in an app with its own guide.
async function withSkills(t) {
  const work = await repository(t)
  work.put('.agents/skills/ours/SKILL.md', '# Ours\n')
  work.put('apps/web/AGENTS.md', '# Web\n')
  work.put('apps/web/CLAUDE.md', '@AGENTS.md\n')
  work.put('apps/web/.agents/skills/makers/SKILL.md', '# Makers\n')
  work.put('apps/web/.agents/skills/makers/more/one.md', 'One.\n')
  assert.equal(sync(work).code, 0)
  return work
}

const RED = [
  ['no CLAUDE.md', 'claude-md-missing: CLAUDE.md', (r) => r.drop('CLAUDE.md')],
  [
    'no CLAUDE.md in an app that has a guide',
    'claude-md-missing: apps/web/CLAUDE.md',
    (r) => r.drop('apps/web/CLAUDE.md'),
  ],
  [
    'no AGENTS.md in an app that has skills',
    'agents-md-missing: apps/web/AGENTS.md',
    (r) => r.drop('apps/web/AGENTS.md'),
  ],
  [
    'a CLAUDE.md that does not begin with the import',
    'claude-md-first-line: CLAUDE.md',
    (r) => r.put('CLAUDE.md', '# Guide\n\n@AGENTS.md\n'),
  ],
  ['an import with a backslash', 'import-backslash: CLAUDE.md', (r) => r.add('CLAUDE.md', '@docs\\README.md\n')],
  [
    'a copy that lacks a file',
    'skill-missing: apps/web/.claude/skills/makers/more/one.md',
    (r) => r.drop('apps/web/.claude/skills/makers/more/one.md'),
  ],
  [
    'a copy that says something else',
    'skill-differs: .claude/skills/ours/SKILL.md',
    (r) => r.add('.claude/skills/ours/SKILL.md', 'More.\n'),
  ],
  [
    'a file that only the copy has',
    'skill-extra: .claude/skills/ours/new.md',
    (r) => r.put('.claude/skills/ours/new.md', 'New.\n'),
  ],
  [
    'a skill that only the copy has',
    'skill-orphan: apps/web/.claude/skills/other',
    (r) => r.put('apps/web/.claude/skills/other/SKILL.md', '# Other\n'),
  ],
]

describe('agents:sync', { concurrency: 4 }, () => {
  test('it copies each skill beside its app, byte for byte, and then has nothing to do', async (t) => {
    const work = await withSkills(t)
    for (const file of ['skills/makers/SKILL.md', 'skills/makers/more/one.md']) {
      const [source, copy] = ['.agents', '.claude'].map((top) => readFileSync(join(work.root, 'apps/web', top, file)))
      assert.ok(source.equals(copy), file)
    }
    assert.ok(!existsSync(join(work.root, '.claude/skills/makers')))
    assert.deepEqual(sync(work, '--check').lines, ['agents: ok (2 skills, 2 places)'])
    assert.deepEqual(sync(work).lines, ['agents: ok (2 skills, 2 places)'])
  })

  for (const [what, says, change] of RED) {
    test(`red: ${what}`, async (t) => {
      const work = await withSkills(t)
      change(work)
      const { code, fails } = sync(work, '--check')
      assert.deepEqual(fails, [says])
      assert.equal(code, 1)
    })
  }

  test('a link in place of a skill is named and not followed', async (t) => {
    const work = await withSkills(t)
    work.put('elsewhere/SKILL.md', '# Elsewhere\n')
    symlinkSync(join(work.root, 'elsewhere'), join(work.root, '.agents/skills/linked'), 'junction')
    assert.deepEqual(sync(work).fails, ['skill-link: .agents/skills/linked'])
    assert.ok(!existsSync(join(work.root, '.claude/skills/linked')))
  })

  test('the check writes nothing, and an unknown argument is refused', async (t) => {
    const work = await withSkills(t)
    work.add('.agents/skills/ours/SKILL.md', 'More.\n')
    assert.equal(sync(work, '--check').code, 1)
    assert.equal(work.read('.claude/skills/ours/SKILL.md'), '# Ours\n')
    assert.equal(sync(work, '--fix').code, 2)
  })
})
