// Not a test: it makes a small true repository in a temporary folder, for the tests of the checks. Every rule holds in it.
// A test breaks one thing and looks at what the check says. The real project is never touched.
import { execFileSync } from 'node:child_process'
import { appendFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { main as checkDocs } from '../check-docs.mjs'
import { main as checkWork } from '../check-work.mjs'
import { main as writeMap } from '../map.mjs'

// A git hook runs these tests too, and hands its own repository down in GIT_*: these tests want none of it, and nothing
// of the settings of the person who runs them.
for (const name of Object.keys(process.env)) if (name.startsWith('GIT_')) delete process.env[name]
const made = mkdtempSync(join(tmpdir(), 'ziwi-checks-'))
process.on('exit', () => rmSync(made, { recursive: true, force: true, maxRetries: 5 }))
writeFileSync(
  join(made, 'gitconfig'),
  '[user]\n\tname = Test\n\temail = test@example.com\n[core]\n\tautocrlf = false\n',
)
process.env.GIT_CONFIG_GLOBAL = join(made, 'gitconfig')
process.env.GIT_CONFIG_NOSYSTEM = '1'

const page = (...lines) => `${lines.join('\n')}\n`
const json = (value) => `${JSON.stringify(value, null, 2)}\n`
const partPage = (purpose, ...offers) =>
  page(
    '# Part',
    '',
    '## Purpose',
    '',
    purpose,
    '',
    '## What others may use',
    '',
    ...(offers.length > 0 ? offers.map((file) => `- \`${file}\`: what it gives.`) : ['- Nothing.']),
    '',
    '## Rules for this part',
    '',
    '- None.',
    '',
    '## Check',
    '',
    '`pnpm run lint`',
    '',
    '## What can fail',
    '',
    '- Nothing yet.',
  )

export const PROOF = '`pnpm verify` printed `verify: PASS all 1 stages (1.0s)`.'
// `docs: null` leaves the heading "Docs that change" out, as a plan from before that rule does.
export const plan = ({
  title = 'A plan',
  approved = '',
  needs = 'S1',
  branch = '',
  items = '- [ ] It works. (S1)',
  docs = '- None.',
  changes = '- New: none.',
  proof = '',
} = {}) =>
  page(
    `# ${title}`,
    '',
    `Approved:${approved && ` ${approved}`}`,
    '',
    `Needs: ${needs}`,
    '',
    `Branch:${branch && ` ${branch}`}`,
    '',
    '## Done means',
    '',
    items,
    '',
    ...(docs === null ? [] : ['## Docs that change', '', docs, '']),
    '## Tests and settings that change',
    '',
    changes,
    '',
    '## Proof',
    '',
    proof || '_The command that shows it works, and the line it printed._',
  )
export const ticket = ({ title = 'A ticket', needs = 'none', branch = '', proof = '' } = {}) =>
  page(
    `# ${title}`,
    '',
    'Asked: the owner',
    '',
    `Needs: ${needs}`,
    '',
    `Branch:${branch && ` ${branch}`}`,
    '',
    '## Proof',
    '',
    proof || '_The command that shows it works, and the line it printed._',
  )

const FILES = {
  '.gitignore': 'node_modules\ndist\n',
  'package.json': json({
    name: 'small',
    private: true,
    type: 'module',
    scripts: { verify: 'node scripts/verify.mjs', lint: 'node -e 0', map: 'node scripts/map.mjs' },
    stages: ['lint'],
    parts: ['apps/*', 'apps/api/src/modules/*', 'packages/*'],
    devDependencies: { knip: '6.58.0' },
  }),
  'lefthook.yml': 'pre-commit:\n',
  'README.md': page('# Small shop', '', 'Start at [the docs](docs/README.md).'),
  'AGENTS.md': page('# Guide', '', 'Start at `work/HANDOFF.md`. Run `pnpm run lint`.'),
  'CLAUDE.md': '@AGENTS.md\n',
  'docs/README.md': page(
    '# Docs',
    '',
    '| Question | Page |',
    '| --- | --- |',
    '| What must it do? | [requirements](requirements.md) |',
    '| What does a word mean? | [words](../GLOSSARY.md) |',
    '| Where is the code? | [map](CODEBASE_MAP.md) |',
    '| Why? | [records](adr/) |',
    '| What did the owner say? | [his words](client-decisions/) |',
    '| Which version? | [versions](reference/docs-sources.md) |',
    '| What can only the owner answer? | [questions](open-questions.md) |',
    '| How is it built? | [the parts](architecture/c4-model.md), [the API](architecture/backend-design.md) |',
    '| How is code written? | [code](conventions/code.md) |',
    '| How is it released, and when does it grow? | [release](how-to/release.md), [grow](how-to/grow.md) |',
    '| Where is the form of a part? | [the form](templates/part-readme.md) |',
    '| What runs where? | [the server](devops-ci-note.md) |',
  ),
  'GLOSSARY.md': page('# Words', '', 'A bag is what a buyer chose.'),
  'docs/requirements.md': page(
    '# Needs',
    '',
    '| # | Need |',
    '| --- | --- |',
    '| S1 | A menu |',
    '| S2 | Three languages (owner decision 0001) |',
    '| D1 | A list of orders |',
    '',
    '- R1. A price is a whole number.',
  ),
  'docs/open-questions.md': page('# Questions', '', 'Which country is the first?'),
  'docs/devops-ci-note.md': page('# The server', '', 'Nothing runs there yet.'),
  'docs/adr/README.md': page('# Records', '', 'One row for each.'),
  'docs/adr/_template.md': page('# NNNN', '', '_What was decided._'),
  'docs/adr/0001-one-repository.md': page('# 0001', '', 'One repository, for S1.'),
  'docs/architecture/c4-model.md': page(
    '# The parts',
    '',
    '- `apps/api`: the rules.',
    '- `apps/web`: the shop.',
    '- `packages/client`: asks the API.',
  ),
  'docs/architecture/backend-design.md': page('# The API', '', '- `stock`: the pieces.', '- `order`: the orders.'),
  'docs/conventions/code.md': page('# Code', '', 'Plain words.'),
  'docs/how-to/release.md': page('# Release', '', 'The owner makes it.'),
  'docs/how-to/grow.md': page('# Grow', '', 'Cut a long page in two.'),
  'docs/templates/part-readme.md': partPage('_One sentence._'),
  'docs/client-decisions/0001-languages.md': page(
    '# 0001',
    '',
    '## In his words',
    '',
    '> three',
    '',
    '## Changes',
    '',
    '- S2: new.',
  ),
  'docs/reference/docs-sources.md': page(
    '# Versions',
    '',
    '| Package | Version |',
    '| --- | --- |',
    '| knip | 6.58.0 |',
    '| zod | 4.6.7 |',
  ),
  'work/README.md': page('# Work', '', 'The folder is the state.'),
  'work/HANDOFF.md': page('# Handoff', '', 'Go on with [plan 01](plans/active/01-first.md).'),
  'work/ROADMAP.md': page('# Roadmap', '', 'Step 1 builds S1.'),
  'work/plans/_template.md': plan({ title: '00: name', needs: 'S0' }),
  'work/tickets/_template.md': ticket({ title: '000: name' }),
  'work/plans/done/00-foundation.md': plan({
    title: '00: Foundation',
    approved: 'the owner',
    needs: 'none',
    branch: 'main',
    items: '- [x] It stands.',
    proof: PROOF,
  }),
  'work/plans/active/01-first.md': plan({ title: '01: First' }),
  'work/tickets/backlog/001-small.md': ticket({ title: '001: Small' }),
  'apps/api/package.json': json({
    name: '@small/api',
    scripts: { emit: 'node -e 0', test: 'node --test "test/**/*.test.ts"' },
    dependencies: { zod: '4.6.7' },
  }),
  'apps/api/README.md': partPage('Holds the rules. It has more to say.', './openapi.json'),
  'apps/api/openapi.json': '{}\n',
  'apps/api/src/main.ts':
    "import { config } from './config.js'\nimport { stock } from './modules/stock/stock.js'\n\nexport const app = [config, stock]\n",
  'apps/api/src/config.ts': 'export const config = 1\n',
  'apps/api/src/modules/stock/README.md': partPage('Keeps the pieces.', './stock.ts'),
  'apps/api/src/modules/stock/stock.ts': "import { config } from '../../config.js'\n\nexport const stock = config\n",
  'apps/api/src/modules/stock/table.ts': 'export const table = 1\n',
  'apps/api/src/modules/order/README.md': partPage('Keeps the orders.', './order.ts'),
  'apps/api/src/modules/order/order.ts': "import { stock } from '../stock/stock.js'\n\nexport const order = stock\n",
  'packages/client/package.json': json({ name: '@small/client', exports: './src/index.ts' }),
  'packages/client/README.md': partPage('Asks the API.', './src/index.ts'),
  'packages/client/src/index.ts': 'export const client = 1\n',
  'apps/web/package.json': json({
    name: '@small/web',
    scripts: { test: 'node --test "test/**/*.test.mjs"' },
    dependencies: { '@small/client': 'workspace:*' },
  }),
  'apps/web/README.md': partPage('Shows the shop.'),
  'apps/web/src/page.ts': "import { client } from '@small/client'\n\nexport const page = client\n",
}

function handle(root) {
  const at = (file) => join(root, file)
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
  // Runs one check on this repository: its exit code, every line, the problems and the notes.
  const look = async (word, main, argv = []) => {
    const lines = []
    const code = await main({ argv, root, log: (line) => lines.push(line) })
    const after = (start) => lines.filter((line) => line.startsWith(start)).map((line) => line.slice(start.length))
    return { code, lines, fails: after(`${word}: FAIL `), notes: after(`${word}: note: `) }
  }
  return {
    root,
    git,
    read: (file) => readFileSync(at(file), 'utf8'),
    put(file, text) {
      mkdirSync(dirname(at(file)), { recursive: true })
      writeFileSync(at(file), text)
    },
    add: (file, text) => appendFileSync(at(file), text),
    edit(file, from, to) {
      const text = readFileSync(at(file), 'utf8')
      if (text.split(from).length !== 2) throw new Error(`${file} does not hold this once: ${from}`)
      writeFileSync(
        at(file),
        text.replace(from, () => to),
      )
    },
    drop: (file) => rmSync(at(file), { recursive: true }),
    commit(message = 'a change') {
      git('add', '-A')
      git('commit', '-q', '-m', message)
    },
    docs: (...argv) => look('docs', checkDocs, argv),
    work: (...argv) => look('work', checkWork, argv),
    map: (...argv) => look('map', writeMap, argv),
  }
}

let template = null
async function makeTemplate() {
  const work = handle(join(made, 'template'))
  for (const [file, text] of Object.entries(FILES)) work.put(file, text)
  work.git('init', '-q', '-b', 'main')
  work.git('add', '-A')
  await work.map('--stage')
  work.git('commit', '-q', '-m', 'foundation')
  return work.root
}

/** A repository of its own for the test `t`, gone when the test ends. */
export async function repository(t) {
  template ??= makeTemplate()
  const from = await template
  const root = mkdtempSync(join(made, 'r-'))
  cpSync(from, root, { recursive: true })
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 5 }))
  return handle(root)
}
