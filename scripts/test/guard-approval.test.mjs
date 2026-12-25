// The question of scripts/guard.mjs before a file tool fills or changes the approval of a plan. An approval is what the
// work check reads as one (`fields` and `isApproved` in scripts/map.mjs), so each row below is also put to those two: the
// guard asks exactly when that reading says "approved" afterwards and did not say the same before.
import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { copyFileSync, existsSync, readFileSync, realpathSync } from 'node:fs'
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const SCRATCH = realpathSync.native(await mkdtemp(join(tmpdir(), 'ziwishop-approval-')))
after(() => rm(SCRATCH, { recursive: true, force: true }))
const PROJECT = join(SCRATCH, 'project')
await mkdir(join(PROJECT, 'scripts'), { recursive: true })
await mkdir(join(PROJECT, 'docs'))
for (const name of ['guard', 'verify', 'map', 'check-docs', 'check-work']) {
  copyFileSync(fileURLToPath(new URL(`../${name}.mjs`, import.meta.url)), join(PROJECT, 'scripts', `${name}.mjs`))
}
const GUARD = join(PROJECT, 'scripts', 'guard.mjs')
const { fields, isApproved, section, workFiles } = await import(pathToFileURL(join(PROJECT, 'scripts', 'map.mjs')).href)
const { changedLines: checked } = await import(pathToFileURL(join(PROJECT, 'scripts', 'check-work.mjs')).href)
// The guard exports two names and its own tests pin them, so a copy that exports more is what is asked here.
const OPEN = join(PROJECT, 'scripts', 'guard-open.mjs')
await writeFile(
  OPEN,
  `${readFileSync(GUARD, 'utf8')}\nexport { approvalIn, approvalOf, changedLines, changesOf, movedIn, widenedIn }\n`,
)
const { approvalIn, approvalOf, changedLines, changesOf, movedIn, widenedIn } = await import(pathToFileURL(OPEN).href)

const ROOT = 'C:\\work\\acme-api'
const PLAN = 'work/plans/active/0002-book-a-room.md'
const EMPTY = '# 0002: Book a room\n\nApproved:\n\nNeeds: R2\n\nBranch:\n\n## Goal\n\nIt works.\n'
const YES = 'Approved: 2027-01-04, by the owner'
const FILLED = EMPTY.replace('Approved:', YES)

// What the work check would read in the file `path` when it holds `text`: the approval, or null.
const readAs = (text, path = PLAN) => {
  const [work] = workFiles([path], () => text.replace(/\r\n?/g, '\n'))
  return work && isApproved(work) ? work.approved[0] : null
}
// The guard's answer for one call on a plan that holds `text` (null: no such file).
function ask(tool, input, text, path = PLAN) {
  const read = () => {
    if (text === null) throw new Error('ENOENT')
    return text
  }
  return approvalIn({ tool_name: tool, tool_input: { file_path: `${ROOT}/${path}`, ...input }, cwd: ROOT }, ROOT, read)
}
// Three calls that turn `before` into `after`, one for each tool.
const ways = (before, after) => [
  ['Write', { content: after }],
  ...(before === null
    ? []
    : [
        ['Edit', { old_string: before, new_string: after }],
        [
          'MultiEdit',
          {
            edits: [
              { old_string: before, new_string: 'a step' },
              { old_string: 'a step', new_string: after },
            ],
          },
        ],
      ]),
]

// ---- what counts as an approval ----------------------------------------------------------------

const line = (text) => EMPTY.replace('Approved:', text)
const ROWS = [
  // [what, before, after, asked]
  ['the line is filled', EMPTY, FILLED, true],
  ['one letter is enough', EMPTY, line('Approved:x'), true],
  ['the filled line says something else', FILLED, line('Approved: 2027-01-05, by the owner'), true],
  ['a new plan with a filled line', null, FILLED, true],
  ['a new plan with an empty line', null, EMPTY, false],
  ['another line, the approval empty', EMPTY, EMPTY.replace('It works.', 'It works well.'), false],
  ['another line, the approval as it was', FILLED, FILLED.replace('It works.', 'It works well.'), false],
  ['the approval is taken out', FILLED, EMPTY, false],
  ['blanks at its end', FILLED, line(`${YES}   `), false],
  ['small letters', EMPTY, line('approved: 2027-01-04, by the owner'), false],
  ['capitals', EMPTY, line('APPROVED: 2027-01-04'), false],
  ['a blank before the colon', EMPTY, line('Approved : 2027-01-04'), false],
  ['blanks before the word', EMPTY, line('  Approved: 2027-01-04'), false],
  ['a list item', EMPTY, line('- Approved: 2027-01-04'), false],
  ['a quote', EMPTY, line('> Approved: 2027-01-04'), false],
  ['bold', EMPTY, line('**Approved:** 2027-01-04'), false],
  ['a fenced block', EMPTY, line('```text\nApproved: 2027-01-04\n```'), false],
  ['a fenced block of tildes that is never closed', EMPTY, line('~~~\nApproved: 2027-01-04'), false],
  [
    'an empty line, and a filled one in a fenced block',
    EMPTY,
    line('Approved:\n\n```\nApproved: 2027-01-04\n```'),
    false,
  ],
  ['after a closed fenced block', EMPTY, line('```\nx\n```\nApproved: 2027-01-04'), true],
  ['a comment', EMPTY, line('<!--\nApproved: 2027-01-04\n-->'), false],
  ['only a comment behind it', EMPTY, line('Approved: <!-- the owner fills this -->'), false],
  ['after a comment', EMPTY, line('<!-- x -->\nApproved: 2027-01-04'), true],
  [
    'after a comment that a code span only names',
    EMPTY,
    line('`<!--` opens a comment.\n\nApproved: 2027-01-04\n\n`-->` closes it.'),
    true,
  ],
  ["the form's own words in italics", EMPTY, line('Approved: *the owner writes the day here*'), false],
  [
    'the same words without the marks',
    line('Approved: *the owner writes the day here*'),
    line('Approved: the owner writes the day here'),
    true,
  ],
  ['a second, filled line: the check refuses such a plan', EMPTY, `${EMPTY}\n${YES}\n`, false],
  [
    'the empty one of two lines is taken out',
    `${EMPTY}\n${YES}\n`,
    `${EMPTY.replace('Approved:\n\n', '')}\n${YES}\n`,
    true,
  ],
  ['a second line for a plan that was approved', FILLED, `${FILLED}\nApproved: x\n`, false],
  ['Windows line ends, filled', EMPTY.replaceAll('\n', '\r\n'), FILLED.replaceAll('\n', '\r\n'), true],
  [
    'Windows line ends, another line',
    FILLED.replaceAll('\n', '\r\n'),
    FILLED.replace('works', 'runs').replaceAll('\n', '\r\n'),
    false,
  ],
  ['only the line ends change', FILLED.replaceAll('\n', '\r\n'), FILLED, false],
  ['a lone carriage return before it', null, `# x\r${YES}`, true],
  ['a mark of the encoding before it', null, `\ufeff${YES}\n`, false],
]
for (const [what, before, after, asked] of ROWS) {
  test(`red: ${what}: ${asked ? 'the owner is asked' : 'no question'}, by the reading of the work check and by each tool`, () => {
    const then = readAs(after)
    assert.equal(
      then !== null && then !== (before === null ? null : readAs(before)),
      asked,
      'what the work check reads',
    )
    for (const [tool, input] of ways(before, after)) assert.equal(ask(tool, input, before), asked ? PLAN : null, tool)
  })
}

test('red: a made-up text is read as the work check reads it, whatever fences, comments, spans and line ends it holds', () => {
  const PIECES = [
    'Approved:',
    'Approved:',
    'Approved: x',
    ' ',
    '\n',
    '\n',
    '\n',
    '\n\n',
    '\r',
    '\r\n',
    '\t',
    '`',
    '``',
    '```',
    '~~~',
    '\n```\n',
    '\n~~~~\n',
    '<!--',
    '-->',
    '<!-->',
    '*',
    '*x*',
    '- ',
    '> ',
    '1. ',
    '# ',
    '|',
    'x',
    '\u00a0',
    '\u2028',
    '\v',
    'approved: x',
    '<!',
    '--',
    '>',
    '\0',
    '..',
  ]
  let seed = 20261223
  const next = (below) => {
    seed = (Math.imul(seed ^ (seed >>> 15), 2246822519) + 1831565813) | 0
    return (seed >>> 0) % below
  }
  let approved = 0
  for (let round = 0; round < 40_000; round += 1) {
    const text = Array.from({ length: 2 + next(16) }, () => PIECES[next(PIECES.length)])
      .join('')
      .replace(/\r\n?/g, '\n')
    const lines = fields(text, 'Approved')
    const wanted = lines.length === 1 ? lines[0] : ''
    if (wanted !== '') approved += 1
    assert.equal(approvalOf(text), wanted, JSON.stringify(text))
  }
  assert.ok(approved > 4000, `${approved} of them were approvals`)
})

// ---- what the call does ------------------------------------------------------------------------

test('red: an Edit is applied as the tool applies it, and one the tool refuses asks nothing', () => {
  const edit = (old_string, new_string, text = EMPTY, more = {}) =>
    ask('Edit', { old_string, new_string, ...more }, text)
  assert.equal(edit('Approved:', YES), PLAN)
  assert.equal(edit('Approved:\n', `${YES}\n`), PLAN)
  assert.equal(edit('Approved:\r\n', `${YES}\r\n`, EMPTY.replaceAll('\n', '\r\n')), PLAN)
  assert.equal(edit('Approved:\n\nNeeds: R2', 'Approved: Needs: R2'), PLAN, 'two lines made one')
  assert.equal(edit('No such text', YES), null, 'not found: the tool fails by itself')
  assert.equal(edit('Approved:\nNeeds', YES), null)
  // Two places and no `replace_all`: the tool refuses it. With it, each place changes.
  const twice = `${EMPTY}\nApproved: is a line of its own.\n`.replace('Approved: is', ' Approved: is')
  assert.equal(edit('Approved:', YES, twice), null)
  assert.equal(edit('Approved:', YES, twice, { replace_all: true }), PLAN)
  // An empty old text makes a file, and is refused for one that holds something.
  assert.equal(edit('', FILLED, null), PLAN)
  assert.equal(edit('', FILLED, ''), PLAN)
  assert.equal(edit('', FILLED, EMPTY), null)
  assert.equal(edit('Approved:', YES, null), null)
  // A replacement is a text, never a pattern.
  assert.equal(edit('Approved:', 'Approved:$', line('Approved:')), PLAN)
  assert.equal(edit('R2', "$'", FILLED), null)
  // Claude Code finds a text also when only its quotes are the straight ones.
  assert.equal(
    edit(
      "Approved:\n\nGoal: the client's",
      "Approved: x\n\nGoal: the client's",
      'Approved:\n\nGoal: the client\u2019s \u201croom\u201d\n',
    ),
    PLAN,
  )
})

test('red: the edits of one MultiEdit come one after the other, and one that fails takes them all back', () => {
  const edits = (list, text = EMPTY) =>
    ask(
      'MultiEdit',
      { edits: list.map(([old_string, new_string, replace_all]) => ({ old_string, new_string, replace_all })) },
      text,
    )
  assert.equal(
    edits([
      ['R2', 'R3'],
      ['Approved:', YES],
    ]),
    PLAN,
  )
  assert.equal(
    edits([
      ['Approved:', 'Appr'],
      ['Appr', YES],
    ]),
    PLAN,
  )
  assert.equal(
    edits([
      ['Approved:', YES],
      [YES, 'Approved:'],
    ]),
    null,
    'filled and emptied',
  )
  assert.equal(
    edits([
      ['Approved:', YES],
      ['No such text', 'x'],
    ]),
    null,
  )
  assert.equal(
    edits([
      ['R2', 'R3'],
      ['It works.', 'It runs.'],
    ]),
    null,
  )
  assert.equal(edits([['', FILLED]], null), PLAN)
})

test('a call without the fields of its tool asks nothing: the tool refuses it', () => {
  for (const [tool, input] of [
    ['Write', {}],
    ['Write', { content: 7 }],
    ['Edit', {}],
    ['Edit', { old_string: 'Approved:' }],
    ['Edit', { old_string: 1, new_string: YES }],
    ['MultiEdit', {}],
    ['MultiEdit', { edits: 'x' }],
    ['MultiEdit', { edits: [null] }],
    ['Write', { content: FILLED, file_path: undefined }],
  ]) {
    assert.equal(ask(tool, input, EMPTY), null, `${tool} ${JSON.stringify(input)}`)
  }
})

// ---- what an approved plan may change in the checks ----------------------------------------------

const HEAD = '## Tests and settings that change'
const listed = (text, plan = FILLED) => `${plan}\n${HEAD}\n\n${text}\n\n## Proof\n\nNothing yet.\n`
const ONE = '- `tests/acceptance/R2-book.test.ts`: the client moved the hour.'
const LISTS = [
  // [what, before, after, asked]
  ['a file is added', listed(ONE), listed(`${ONE}\n- \`vitest.config.ts\`: a longer wait.`), true],
  ['a file stands in place of another', listed(ONE), listed(ONE.replace('R2-book', 'R3-cancel')), true],
  ['the section is new', FILLED, listed(ONE), true],
  ['the first line of an empty section', listed(''), listed(ONE), true],
  ['a folder in place of a file', listed(ONE), listed('- `tests/acceptance/`: the client moved the hour.'), true],
  [
    'a file in a comment of the section, which the work check reads too',
    listed(ONE),
    listed(`${ONE}\n<!-- vitest.config.ts -->`),
    true,
  ],
  [
    'a section that was a comment',
    listed(ONE).replace(HEAD, `<!--\n${HEAD}`).replace('## Proof', '-->\n\n## Proof'),
    listed(ONE),
    true,
  ],
  ['a second section of the name comes first', `${listed('- nothing')}\n${HEAD}\n\n${ONE}\n`, listed(ONE), true],
  ['a file is taken out', listed(`${ONE}\n- \`vitest.config.ts\`: a longer wait.`), listed(ONE), false],
  ['the order changes', listed('- `a.ts`\n- `b.ts`'), listed('- `b.ts`\n- `a.ts`'), false],
  [
    'another part of the plan',
    listed(ONE),
    listed(ONE).replace('Nothing yet.', 'pnpm run verify: `vitest.config.ts` passes.'),
    false,
  ],
  [
    'a second section of the name, which the work check does not read',
    listed(ONE),
    `${listed(ONE)}\n${HEAD}\n\n- \`vitest.config.ts\`\n`,
    false,
  ],
  ['the plan is not approved yet', listed(ONE, EMPTY), listed(`${ONE}\n- \`vitest.config.ts\``, EMPTY), false],
  [
    'a file told as new is now one that changes',
    listed('- New: `a.ts`, `b.ts`.\n- Changed: `b.ts`.'),
    listed('- New: `b.ts`.\n- Changed: `a.ts`, `b.ts`.'),
    true,
  ],
  [
    'a line that said "none" opens',
    listed('- New: `a.ts`.\n- Changed: none, `a.ts` stays.'),
    listed('- New: `a.ts`.\n- Changed: `a.ts` stays.'),
    true,
  ],
  [
    'a file that changes is now told as new',
    listed('- New: `b.ts`.\n- Changed: `a.ts`, `b.ts`.'),
    listed('- New: `a.ts`, `b.ts`.\n- Changed: `b.ts`.'),
    false,
  ],
  [
    'Windows line ends, a file is added',
    listed(ONE).replaceAll('\n', '\r\n'),
    listed(`${ONE}\n- \`vitest.config.ts\``).replaceAll('\n', '\r\n'),
    true,
  ],
]
for (const [what, before, after, asked] of LISTS) {
  test(`red: an approved plan, ${what}: ${asked ? 'the owner is asked' : 'no question'}`, () => {
    for (const [tool, input] of ways(before, after)) {
      const read = () => before
      assert.equal(
        widenedIn({ tool_name: tool, tool_input: { file_path: `${ROOT}/${PLAN}`, ...input }, cwd: ROOT }, ROOT, read),
        asked ? PLAN : null,
        tool,
      )
      assert.equal(ask(tool, input, before), null, `${tool}: the approval itself stays`)
    }
  })
}

test('red: the section is the one the work check reads, whatever fences, comments and headings a made-up text holds', () => {
  const PIECES = [
    HEAD,
    HEAD,
    `${HEAD} ##`,
    HEAD.toUpperCase(),
    '## Proof',
    '# x',
    '### y',
    '\n',
    '\n',
    '\n',
    '\n\n',
    '```',
    '\n~~~\n',
    '`',
    '<!--',
    '-->',
    ' ',
    'a.ts',
    '`b.ts`',
    '- ',
    '> ',
    '\t',
  ]
  let seed = 20261224
  const next = (below) => {
    seed = (Math.imul(seed ^ (seed >>> 15), 2246822519) + 1831565813) | 0
    return (seed >>> 0) % below
  }
  let found = 0
  for (let round = 0; round < 40_000; round += 1) {
    const text = Array.from({ length: 2 + next(16) }, () => PIECES[next(PIECES.length)]).join('')
    const wanted = section(text, 'Tests and settings that change') ?? ''
    if (wanted.trim() !== '') found += 1
    assert.equal(changesOf(text), wanted, JSON.stringify(text))
  }
  assert.ok(found > 2000, `${found} of them had one`)
})

test('red: the lines that say what changes are the ones the work check reads', () => {
  const PIECES = [
    '- ',
    '* ',
    '  - ',
    'New:',
    'Changed:',
    'Changed:',
    '**Changed:**',
    '__new__ :',
    'changed',
    ':',
    'none',
    'nothing',
    'nonesuch',
    '\n',
    '\n',
    '\n',
    ' ',
    '`a.ts`',
    'b.ts',
    '\t',
    '**',
  ]
  let seed = 20261225
  const next = (below) => {
    seed = (Math.imul(seed ^ (seed >>> 15), 2246822519) + 1831565813) | 0
    return (seed >>> 0) % below
  }
  let found = 0
  for (let round = 0; round < 40_000; round += 1) {
    const text = Array.from({ length: 2 + next(14) }, () => PIECES[next(PIECES.length)]).join('')
    const wanted = checked(text)
    if (wanted !== '') found += 1
    assert.equal(changedLines(text), wanted, JSON.stringify(text))
  }
  assert.ok(found > 4000, `${found} of them had one`)
})

test('red: an approved plan stays with its branch', () => {
  const branch = (name, text = FILLED) => text.replace('Branch:', `Branch:${name && ` ${name}`}`)
  const moved = (before, after) =>
    ways(before, after).map(([tool, input]) =>
      movedIn(
        { tool_name: tool, tool_input: { file_path: `${ROOT}/${PLAN}`, ...input }, cwd: ROOT },
        ROOT,
        () => before,
      ),
    )
  const [asked, silent] = [
    [PLAN, PLAN, PLAN],
    [null, null, null],
  ]
  assert.deepEqual(moved(branch('0002-a'), branch('0003-b')), asked)
  // Emptied and then filled again is the same move in two edits, so the first of the two asks.
  assert.deepEqual(moved(branch('0002-a'), branch('')), asked, 'emptied')
  assert.deepEqual(moved(branch('0002-a'), branch('0002-a').replace('Branch: 0002-a', '')), asked, 'the line taken out')
  assert.deepEqual(moved(branch(''), branch('0003-b')), silent, 'it had none')
  assert.deepEqual(moved(branch('0002-a'), branch('0002-a').replace('works', 'runs')), silent)
  assert.deepEqual(moved(branch('0002-a', EMPTY), branch('0003-b', EMPTY)), silent, 'the plan is not approved')
  assert.deepEqual(
    moved(`${branch('0002-a')}\n\`\`\`\nBranch: x\n\`\`\`\n`, `${branch('0002-a')}\n\`\`\`\nBranch: y\n\`\`\`\n`),
    silent,
    'an example is no branch',
  )
  const under = (text) => text.replace('Approved:', '```\nBranch: x\n```\n\nApproved:')
  assert.deepEqual(
    moved(under(branch('0002-a')), under(branch('0003-b'))),
    asked,
    'an example above the line does not hide it',
  )
})

// ---- which files -------------------------------------------------------------------------------

test('red: every page below work/plans is asked about, and nothing else', () => {
  const write = (path) => ask('Write', { content: FILLED }, null, path)
  for (const path of [
    PLAN,
    'work/plans/done/0001-foundation.md',
    'work/plans/done/2027/0001-foundation.md',
    'work/plans/0003-no-state.md',
    'work/plans/_template.md',
  ])
    assert.equal(write(path), path)
  for (const path of [
    'work/tickets/backlog/0003-x.md',
    'work/README.md',
    'work/plans.md',
    'work/plans/active/notes.txt',
    'docs/work/plans/active/0002-x.md',
    'work/plans-old/0002-x.md',
    'README.md',
    '.claude/worktrees/work/plans/active/0002-x.md',
    'web/.claude/worktrees/b/work/plans/active/0002-x.md',
  ])
    assert.equal(write(path), null, path)
  assert.equal(
    write('.claude/worktrees/b/work/plans/active/0002-x.md'),
    '.claude/worktrees/b/work/plans/active/0002-x.md',
    'a second copy of the project that the agent works in',
  )
  for (const tool of ['Read', 'NotebookEdit', 'Bash', 'Grep'])
    assert.equal(ask(tool, { content: FILLED }, null), null, tool)
})

test('red: the same file by a relative path, by other marks and in other capitals', () => {
  const from = (file_path, cwd = ROOT, root = ROOT) =>
    approvalIn({ tool_name: 'Write', tool_input: { file_path, content: FILLED }, cwd }, root, () => EMPTY)
  for (const path of [
    PLAN,
    PLAN.replaceAll('/', '\\'),
    `./${PLAN}`,
    `src/../${PLAN}`,
    `C:/work/acme-api/${PLAN}`,
    `c:\\WORK\\acme-api\\work\\plans\\active\\0002-book-a-room.md`,
    `${PLAN}.`,
    `${PLAN}::$DATA`,
    ` ${PLAN} `,
  ]) {
    assert.equal(from(path), PLAN, path)
  }
  assert.equal(from('0002-book-a-room.md', `${ROOT}\\work\\plans\\active`), PLAN)
  assert.equal(from('../plans/active/0002-book-a-room.md', `${ROOT}\\work\\tickets`), PLAN)
  assert.equal(from(PLAN, undefined), PLAN, 'without a folder of the call, from the project')
  assert.equal(from('Work/Plans/active/0002-Book.MD'), 'Work/Plans/active/0002-Book.MD', 'the path as it was written')
  assert.equal(from(PLAN, '/home/dev/acme', '/home/dev/acme'), PLAN)
  assert.equal(from(PLAN, '/home/dev/other', '/home/dev/acme'), null)
})

// ---- the process -------------------------------------------------------------------------------

// Starts the guard as Claude Code does: node, no shell, the call on stdin.
function start(tool, input, cwd = PROJECT) {
  return new Promise((done, fail) => {
    const child = spawn(process.execPath, [GUARD], { cwd: PROJECT, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true })
    const out = { stdout: '', stderr: '' }
    for (const name of ['stdout', 'stderr'])
      child[name].on('data', (chunk) => {
        out[name] += chunk
      })
    child.on('error', fail)
    child.on('close', (code) => done({ code, ...out }))
    child.stdin.end(
      JSON.stringify({ session_id: 's', hook_event_name: 'PreToolUse', tool_name: tool, tool_input: input, cwd }),
    )
  })
}
const ALLOWED = { code: 0, stdout: '', stderr: '' }
const question = (plan) => ({
  code: 0,
  stdout: `${JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'ask', permissionDecisionReason: `This fills or changes the approval of ${plan}. Say yes only if you approve that plan.` } })}\n`,
  stderr: '',
})
async function plan(name, text = EMPTY) {
  const file = join(PROJECT, ...name.split('/'))
  await mkdir(dirname(file), { recursive: true })
  await writeFile(file, text)
  return file
}

test('red: as a process each of the three tools is asked about when it fills the line, and passes when it changes another', async () => {
  const name = 'work/plans/active/0002-three-tools.md'
  const file_path = await plan(name)
  const filled = [
    ['Edit', { old_string: 'Approved:', new_string: YES }],
    ['MultiEdit', { edits: [{ old_string: 'Approved:', new_string: YES }] }],
    ['Write', { content: FILLED }],
  ]
  const other = [
    ['Edit', { old_string: 'works', new_string: 'runs' }],
    ['MultiEdit', { edits: [{ old_string: 'works', new_string: 'runs' }] }],
    ['Write', { content: EMPTY.replace('works', 'runs') }],
  ]
  for (const [tool, input] of filled) assert.deepEqual(await start(tool, { file_path, ...input }), question(name), tool)
  for (const [tool, input] of other) assert.deepEqual(await start(tool, { file_path, ...input }), ALLOWED, tool)
  assert.equal(readFileSync(file_path, 'utf8'), EMPTY, 'the guard writes nothing')
})

test('red: as a process the owner is asked when an approved plan gets one more check to change', async () => {
  const name = 'work/plans/active/0005-one-more.md'
  const file_path = await plan(name, listed(ONE))
  const add = await start('Edit', { file_path, old_string: ONE, new_string: `${ONE}\n- \`vitest.config.ts\`` })
  assert.deepEqual([add.code, add.stderr], [0, ''])
  assert.deepEqual(JSON.parse(add.stdout).hookSpecificOutput, {
    hookEventName: 'PreToolUse',
    permissionDecision: 'ask',
    permissionDecisionReason: `This adds to the tests and settings that ${name} may change. You approved that plan without it. Say yes only if these checks may change.`,
  })
  assert.deepEqual(await start('Edit', { file_path, old_string: 'Nothing yet.', new_string: 'It passed.' }), ALLOWED)
  await plan(name, listed(ONE).replace('Branch:', 'Branch: 0005-one-more'))
  const move = await start('Edit', { file_path, old_string: 'Branch: 0005-one-more', new_string: 'Branch: 0006-other' })
  assert.equal(
    JSON.parse(move.stdout).hookSpecificOutput.permissionDecisionReason,
    `This takes your approval of ${name} off its branch. Say yes only if the same plan goes on under another one.`,
  )
})

test('red: as a process a new plan is asked about when its line is filled, also in a folder that is not there yet', async () => {
  const name = 'work/plans/active/new/0009-new.md'
  assert.ok(!existsSync(join(PROJECT, 'work', 'plans', 'active', 'new')))
  assert.deepEqual(
    await start('Write', { file_path: join(PROJECT, ...name.split('/')), content: FILLED }),
    question(name),
  )
  assert.deepEqual(await start('Write', { file_path: name, content: EMPTY }), ALLOWED)
})

test('red: what is refused is refused as before, and is no question', async () => {
  for (const [file_path, id] of [
    ['work/plans/active/.env.md', 'env-file'],
    ['work/plans/active/:x/0002-x.md', 'input'],
    ['scripts/guard.mjs', 'protected-file'],
  ]) {
    const { code, stdout, stderr } = await start('Write', { file_path, content: FILLED })
    assert.deepEqual([code, stdout], [2, ''], file_path)
    assert.ok(stderr.startsWith(`scripts/guard.mjs blocked this call [${id}]: `), stderr)
  }
})

test('red: a plan reached through a link is the plan: the file the work check reads', async (t) => {
  const name = 'work/plans/active/0003-by-a-link.md'
  await plan(name)
  await symlink(join(PROJECT, 'work', 'plans'), join(PROJECT, 'docs', 'plans-link'), 'junction')
  await symlink(PROJECT, join(SCRATCH, 'project-link'), 'junction')
  const fill = { old_string: 'Approved:', new_string: YES }
  await t.test('a link inside the project, for a file that is there and for a new one', async () => {
    assert.deepEqual(
      await start('Edit', { file_path: 'docs/plans-link/active/0003-by-a-link.md', ...fill }),
      question(name),
    )
    assert.deepEqual(
      await start('Write', { file_path: 'docs/plans-link/active/0004-new.md', content: FILLED }),
      question('work/plans/active/0004-new.md'),
    )
    assert.deepEqual(
      await start('Edit', {
        file_path: 'docs/plans-link/active/0003-by-a-link.md',
        old_string: 'works',
        new_string: 'runs',
      }),
      ALLOWED,
    )
  })
  await t.test('a link beside the project, in the temporary folder', async () => {
    assert.deepEqual(
      await start('Edit', { file_path: join(SCRATCH, 'project-link', ...name.split('/')), ...fill }),
      question(name),
    )
  })
  await t.test('a page that is itself a link', async (st) => {
    try {
      await symlink(join(PROJECT, ...name.split('/')), join(PROJECT, 'docs', 'one.md'), 'file')
    } catch (error) {
      if (error.code === 'EPERM') {
        st.skip('this account may not make a link to a file')
        return
      }
      throw error
    }
    assert.deepEqual(await start('Edit', { file_path: 'docs/one.md', ...fill }), question(name))
  })
})

test(
  'red: in other capitals the guard reads the file the system opens',
  { skip: process.platform !== 'win32' && 'only where capitals name the same file' },
  async () => {
    await plan('work/plans/active/0005-capitals.md', FILLED)
    const path = 'WORK/Plans/ACTIVE/0005-Capitals.md'
    assert.deepEqual(
      await start('Edit', { file_path: path, old_string: 'works', new_string: 'runs' }),
      ALLOWED,
      'it was approved before',
    )
    assert.deepEqual(
      await start('Edit', { file_path: path, old_string: YES, new_string: 'Approved: x' }),
      question(path),
    )
  },
)

test("a long plan is read well inside the guard's own time", async () => {
  for (const text of ['`a` <!-- x --> ', '``` ', '<!-- ', '` `` ``` ', '- [ ] an item, `code` (R2)\n', '\n'].map(
    (part) => `${part.repeat(Math.ceil(500_000 / part.length))}\n${YES}\n`,
  )) {
    const from = performance.now()
    ask('Write', { content: text }, null)
    assert.ok(
      performance.now() - from < 2000,
      `${Math.round(performance.now() - from)} ms for ${JSON.stringify(text.slice(0, 12))}`,
    )
  }
})
