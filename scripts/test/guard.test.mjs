// The guard's own tests: what scripts/guard.mjs blocks, what it asks the owner about, and what it lets through. A copy of
// it runs in a scratch folder under the operating system's temporary folder. Every command and path below is data: it is
// handed to the guard as text and never run.
import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { copyFileSync, readFileSync, realpathSync } from 'node:fs'
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const SCRATCH = realpathSync.native(await mkdtemp(join(tmpdir(), 'ziwishop-guard-')))
after(() => rm(SCRATCH, { recursive: true, force: true }))
const PROJECT = join(SCRATCH, 'project')
await mkdir(join(PROJECT, 'scripts'), { recursive: true })
const GUARD = join(PROJECT, 'scripts', 'guard.mjs')
copyFileSync(fileURLToPath(new URL('../guard.mjs', import.meta.url)), GUARD)
const guard = await import(pathToFileURL(GUARD).href)

// ---- the name test -----------------------------------------------------------------------------

const NAMES = [
  ['.env', true],
  ['.ENV', true],
  ['.env.local', true],
  ['.Env.Local', true],
  ['.env.production', true],
  ['sub/.env', true],
  ['sub\\.env.test', true],
  ['C:\\a\\b/.env', true],
  ['.ENV.EXAMPLE', true],
  ['.env.example.local', true],
  ['.env.', true],
  ['.env.example', false],
  ['sub/.env.example', false],
  ['sub\\.env.example', false],
  ['.envrc', false],
  ['.environment', false],
  ['prod.env', false],
  ['env', false],
  ['env.example', false],
  ['.env/readme.md', false],
  ['', false],
]

for (const [name, secret] of NAMES) {
  test(`the name test: ${JSON.stringify(name)} is ${secret ? 'secret' : 'not secret'}`, () => {
    assert.equal(guard.isSecretEnvName(name), secret)
  })
}

// ---- the red table -----------------------------------------------------------------------------

// The places are made up: `decide` reads no file, so none of them has to exist.
const ROOT = 'C:\\work\\acme-api'
const WHERE = { root: ROOT, temp: 'C:\\Users\\dev\\AppData\\Local\\Temp', claude: 'C:\\Users\\dev\\.claude' }
const judge = (tool, input, where = WHERE) =>
  guard.decide({ tool_name: tool, tool_input: input, cwd: where.root }, where)?.id ?? null

const SHELL = ['Bash', 'PowerShell']
const WRITERS = ['Edit', 'Write', 'MultiEdit', 'NotebookEdit']
// Rows of one shape: [row, tool or tools, input, wanted id or null].
const files = (row, tools, id, paths) => paths.map((path) => [row, tools, { file_path: path }, id])
const inputs = (row, tools, id, list) => list.map((input) => [row, tools, input, id])

const TABLE = [
  ...files('T1', 'Read', 'env-file', [
    `${ROOT}/.env`,
    `${ROOT}\\sub\\.env`,
    '.ENV',
    '.Env.Local',
    'a/b/.env.production',
    'C:\\elsewhere\\.env',
  ]),
  ...files('T1', 'Read', null, [
    '.env.example',
    'sub\\.env.example',
    '.envrc',
    'C:\\elsewhere\\notes.txt',
    '.env.d/readme.md',
  ]),
  ...files('T2', 'Read', 'env-file', [
    '.env.',
    '.env ',
    ' .env',
    '.env::$DATA',
    'sub/.env.local:x',
    'C:.env',
    '.env/',
    '.ENV.EXAMPLE',
    '.env.example.bak',
  ]),
  ...files('T2', 'Read', null, ['.env.example']),
  ...files('T3', WRITERS, 'env-file', ['.env.local']),
  ...files('T3', WRITERS, null, ['.env.example']),
  ...files('T4', WRITERS, 'protected-file', [
    '.claude/settings.json',
    '.claude\\settings.local.json',
    'scripts/guard.mjs',
    `${ROOT}\\Scripts\\GUARD.mjs`,
    'docs/../scripts/./guard.mjs',
    'scripts/guard.mjs.',
    '.claude/settings.json::$DATA',
    'C:scripts/guard.mjs',
  ]),
  ...files('T4', WRITERS, null, ['.claude/skills/x/SKILL.md', 'scripts/other.mjs', 'docs/guard.mjs']),
  ...files('T4', 'Read', null, [
    '.claude/settings.json',
    'scripts/guard.mjs',
    'lefthook.yml',
    '.github/workflows/ci.yml',
  ]),
  ...files('T5', WRITERS, 'hook-file', [
    'lefthook.yml',
    'lefthook-local.yml',
    '.lefthook.yaml',
    '.config/lefthook.toml',
    '.lefthook-local.json',
    '.claude/worktrees/x/lefthook.yml',
  ]),
  ...files('T5', WRITERS, 'protected-file', [
    '.git/hooks/pre-commit',
    '.git/config',
    '.claude/worktrees/x/scripts/guard.mjs',
    '.claude/worktrees/x/.claude/settings.json',
  ]),
  ...files('T5', WRITERS, null, ['commitlint.config.mjs', 'docs/lefthook.md', '.gitignore']),
  ...files('T6', WRITERS, 'ci-file', [
    '.github/workflows/verify.yml',
    '.claude/worktrees/x/.github/workflows/verify.yml',
  ]),
  ...files('T6', WRITERS, null, [
    'docs/devops-ci-note.md',
    'infra/docker/compose.yaml',
    'apps/api/Dockerfile',
    '.dockerignore',
  ]),
  ...files('T7', WRITERS, 'outside-write', [
    'C:\\elsewhere\\x.ts',
    `${ROOT}/../x`,
    `${ROOT}-other/x.ts`,
    'D:x.ts',
    '/etc/hosts',
    '~/x.ts',
    '\\\\server\\share\\x.ts',
    `${WHERE.claude}\\settings.json`,
    `${WHERE.temp}\\..\\x`,
  ]),
  ...files('T7', WRITERS, null, [
    `${WHERE.temp}\\claude\\scratch.txt`,
    `${WHERE.claude}/projects/p/memory/n.md`,
    `${WHERE.claude}/projects/other-project/memory/MEMORY.md`,
    `${WHERE.claude}/plans/p.md`,
    'src/a.ts',
    `${ROOT.toLowerCase()}/src/a.ts`,
  ]),
  ...files('T7', 'Read', null, ['C:\\elsewhere\\x.ts', '/etc/hosts']),
  ...inputs('T8', 'NotebookEdit', 'protected-file', [{ notebook_path: 'scripts/guard.mjs' }]),
  ...inputs('T8', 'NotebookEdit', 'ci-file', [{ notebook_path: '.github/a.ipynb' }]),
  ...inputs('T8', 'NotebookEdit', 'outside-write', [{ notebook_path: 'C:\\elsewhere\\a.ipynb' }]),
  ...inputs('T8', 'NotebookEdit', 'env-file', [{ notebook_path: '.env' }]),
  ...inputs('T8', 'NotebookEdit', null, [{ notebook_path: 'notes/a.ipynb' }]),
  ...inputs('T9', ['Read', ...WRITERS], 'input', [{}, { file_path: 7 }, { file_path: '' }]),
  ...inputs('T9', ['Glob', 'Grep'], 'input', [{}, { pattern: 7 }]),
  ...inputs('T10', 'Glob', 'env-file', [
    { pattern: '**/.env*' },
    { pattern: '.env' },
    { pattern: 'sub/.env.local' },
    { pattern: '**/.ENV.*' },
    { pattern: '{.env,.env.local}' },
    { pattern: '.env.{local,test}' },
    { pattern: 'sub\\.env' },
    { pattern: '*', path: 'sub/.env' },
  ]),
  ...inputs('T10', 'Glob', null, [
    { pattern: '**/.env.example' },
    { pattern: '**/*.ts' },
    { pattern: '*', path: 'src' },
  ]),
  ...inputs('T11', 'Grep', 'env-file', [
    { pattern: 'x', path: '.env' },
    { pattern: 'x', path: 'sub\\.env.local' },
    { pattern: 'x', glob: '.env*' },
    { pattern: 'x', glob: '*.ts,.env' },
  ]),
  ...inputs('T11', 'Grep', null, [
    { pattern: 'x', path: '.env.example' },
    { pattern: 'x', path: 'src' },
    { pattern: '\\.env', path: 'src' },
    { pattern: 'x', glob: '!.env' },
  ]),
  // White space is part of a name in Glob's pattern; in Grep's glob it separates two patterns.
  ...inputs('A3', 'Glob', 'env-file', [
    { pattern: '.env.example backup' },
    { pattern: 'sub\\.env.example backup/x' },
    { pattern: '*.ts .env' },
  ]),
  ...inputs('A3', 'Glob', null, [{ pattern: '**/.env.example' }, { pattern: 'my docs/*.md' }]),
  ...inputs('A3', 'Grep', 'env-file', [{ pattern: 'x', glob: '*.ts .env' }]),
  ...inputs('A3', 'Grep', null, [
    { pattern: 'x', glob: '.env.example backup' },
    { pattern: 'x', glob: '.env.example *.ts' },
    { pattern: 'x', glob: '*.ts,.env.example' },
  ]),
  // A segment of dots and spaces, or one that starts with a colon, opens no file under that name: the path is not read.
  ...files('A2', ['Write', 'Edit'], 'input', [
    '.git/.../../hooks/pre-commit',
    '.git/.../../config',
    '.git/ /../config',
    '.git/:x/../config',
    'scripts/.../../guard.mjs',
    '.claude/.../../settings.json',
    '.claude/.../../settings.local.json',
    '.github/.../../workflows/ci.yml',
    'C:/work/evil/.../../acme-api/src/a.ts',
    '.git\\.. \\config',
    'C::x/a.ts',
  ]),
  ...files('A2', ['Read', 'Edit'], 'input', ['.env/.../..', 'sub/.env.local/.../..']),
  ...inputs('A2', ['Glob', 'Grep'], 'input', [
    { pattern: 'x', path: '.env/.../..' },
    { pattern: 'x', path: 'sub/.env.local/.../..' },
  ]),
  ...files('A2', WRITERS, null, ['src/../package.json', './src/a.ts', 'src/[...slug]/a.ts', 'src//a.ts']),
  // Both paths of a notebook call are judged.
  ...inputs('A2', 'NotebookEdit', 'ci-file', [{ file_path: 'notes/a.ipynb', notebook_path: '.github/a.ipynb' }]),
  ...inputs('A2', 'NotebookEdit', 'env-file', [
    { file_path: 'notes/a.ipynb', notebook_path: '.env' },
    { file_path: '.env', notebook_path: '.github/a.ipynb' },
  ]),
  // The Monitor tool runs its command in Bash.
  ...inputs('A12', 'Monitor', 'env-file', [{ command: 'cat .env' }]),
  ...inputs('A12', 'Monitor', 'push', [{ command: 'git -C . push' }]),
  ...inputs('A12', 'Monitor', 'input', [{ command: 7 }]),
  ...inputs('A12', 'Monitor', null, [{ command: 'gh run watch 12' }, { url: 'https://example.com/.env' }]),
  ...inputs('a tool the guard does not know', ['Task', 'mcp__files__read'], null, [{ file_path: '.env' }]),
]

const shell = (row, id, commands, tools = SHELL) => commands.map((command) => [row, tools, { command }, id])

// The commit message Claude Code writes: a here-document that `reader` reads.
const commitWith = (reader, open = "<<'EOF'") => `git commit -m "$(${reader} ${open}
docs: say what the guard stops

It reads .env and "lefthook.yml", refuses git push and --no-verify,
and doesn't accept
LEFTHOOK=0 git commit
git push origin main
EOF
)"`

const SHELL_TABLE = [
  ...shell('T9', 'input', [undefined, 7, 'x'.repeat(100_001)]),
  ...shell('A4', null, ['a '.repeat(50_000), "cat > ${dir}/notes.md <<'EOF'\ngit push\nEOF"]),
  ...shell('T12', 'env-file', [
    'cat .env',
    'head sub/.env',
    'type .ENV',
    'Get-Content .env',
    'gc .\\sub\\.env.local',
    'cat .e"n"v',
    'cat .e\\nv',
    'cat "my dir/.env"',
    'cat "my dir\\.env.local"',
    'cat ".env"',
    "cat '.env'",
    'cat .env.',
    'git show HEAD:.env',
  ]),
  ...shell('T12', null, ['cat .env.example', 'Get-Content .env.example', 'cat sub/.env.example', 'cat .envrc']),
  ...shell('T13', 'env-file', [
    'cat .env*',
    'ls .env.*',
    'grep KEY .env',
    'Select-String -Path .env -Pattern x',
    'cp .env x',
    'source .env',
    'node --env-file=.env x.js',
    'echo "$(cat .env)"',
    'echo x > .env',
    'cat <.env',
    'ls | cat .env',
    'bash -c "cat .env"',
  ]),
  ...shell('T13', 'env-file', ['echo "`cat .env`"'], ['Bash']),
  ...shell('T13', null, [
    'ls -la',
    'grep -rn TODO src',
    'pnpm start',
    'node -p process.env.HOME',
    'echo "see the .env docs"',
  ]),
  ...shell('T14', 'env-file', ['git add -f .env', 'git add --force sub/.env.local']),
  ...shell('T14', null, ['git add -f openapi.json', 'git add -f --chmod=-x -- openapi.json']),
  ...shell('T15', 'forced-add', [
    'git add -f .',
    'git add -fA',
    'git add --force -- sub/',
    'git add -f *.log',
    'git add -f',
    'git add -f sub\\',
    'git add . --force',
  ]),
  ...shell('T15', null, ['git add -A', 'git add src/a.ts', 'git add .']),
  ...shell('T16', 'push', [
    'git push',
    'git push origin main',
    'git push -u origin main',
    'git push --dry-run',
    'git -C . push origin main',
    'git -c a=b push',
    'git.exe push',
    '"C:\\Program Files\\Git\\bin\\git.exe" push',
    'cd x && git push',
    'git status; git push',
    'X=1 git push',
    'git --git-dir .git push',
    'git push 2>&1',
    'git status\ngit push',
    '(git push)',
    'echo "$(git push)"',
    'if git push; then echo ok; fi',
    'for r in a b; do git push $r; done',
    '! git push',
    '$out = git push',
    '& git push',
    "# don't wait\ngit push",
  ]),
  // What rewrites or removes something on GitHub is blocked, and so is a push that skips the hooks or takes tags along.
  ...shell('Z1', 'forced-push', [
    'git push --force',
    'git push -f',
    'git push origin main --force',
    'git push -uf origin main',
    'git push --force-with-lease',
    'git push origin +main',
    'git push origin :main',
    'git push -d origin topic',
    'git push --delete origin topic',
    'git push --del origin topic',
    'git push --mirror',
    'git push --prune origin',
    'git push --all',
    'git -C . push --force',
    'bash -c "git push --force"',
  ]),
  ...shell('Z1', 'hook-bypass', ['git push --no-verify', 'git push --no-veri origin main']),
  ...shell('Z1', 'tag', ['git push --tags', 'git push --follow-tags', 'git push origin refs/tags/v1']),
  // A question never hides a refusal that stands beside it, before it or behind it.
  ...shell('Z2', 'forced-push', [
    'git push && git push --force',
    'git push --force; git push',
    'bash -c "git push" && git push -f',
  ]),
  ...shell('Z2', 'env-file', ['git push; cat .env', 'cat .env; git push']),
  ...shell('Z2', 'recursive-delete', ['cat .github/workflows/verify.yml && rm -rf ..', 'git push && rm -rf ~']),
  ...shell('Z2', 'hook-bypass', ['cat lefthook.yml; git commit -n -m x', 'git push; LEFTHOOK=0 git commit -m x']),
  ...shell('Z2', 'release', ['echo "$(git push)" && pnpm release', 'echo "$(pnpm release)"; git push']),
  ...shell('T16', 'push', ['git \\\n  push', 'echo a \\; echo b; git push', 'x=`git push`'], ['Bash']),
  ...shell('T16', 'push', ['git `\n  push', 'cd C:\\work\\;git push', 'cd "C:\\work\\"; git push'], ['PowerShell']),
  ...shell('T16', null, [
    'git status',
    'git log --oneline -3',
    'git stash push',
    'git commit -m "docs: how to push"',
    'echo git push',
    '# git push\ngit status',
    'git commit -m "docs: run; git push"',
  ]),
  // A redirect to a handle, written before the word that matters.
  ...shell('A5', 'push', [
    'git 2>&1 push',
    'git >&2 push',
    'echo x >&2; git push',
    'pnpm test & git push',
    'pnpm test 2>&1 & git push',
    'git push 2>&1 | tail -3',
  ]),
  ...shell('A5', 'tag', ['git tag 2>&1 v1']),
  ...shell('A5', 'hook-bypass', ['git commit 2>&1 -n -m x']),
  // A substitution in a quoted text runs whatever stands before it: an apostrophe or a hash sign there hides nothing.
  ...shell('A6', 'release', [
    'echo "it\'s $(pnpm release)"',
    'echo "see #12 $(pnpm release)"',
    'Write-Host "it\'s $(pnpm release)"',
    'cmd /c "echo # & pnpm release"',
    'echo "it\'s $(date) and it\'s $(pnpm release)"',
  ]),
  ...shell('A6', 'push', ['echo "it\'s $(git push)"']),
  ...shell('A6', 'env-file', ['echo "see #1 $(cat .env)"']),
  ...shell('A6', 'hook-bypass', ['echo "see #1 $(LEFTHOOK=0 node x.js)"']),
  ...shell('A6', 'env-file', ['echo "see #1 `cat .env`"'], ['Bash']),
  ...shell('A6', 'release', ['Write-Host "it\'s C:\\$(pnpm release)"'], ['PowerShell']),
  ...shell('A6', null, ['echo "it\'s \\$(pnpm release)"'], ['Bash']),
  ...shell('A6', null, ['Write-Host "it\'s `$(pnpm release)"'], ['PowerShell']),
  ...shell('T17', 'push', [
    'bash -c "git push"',
    "sh -lc 'git push origin main'",
    'cmd /c "git push"',
    'powershell -Command "git push"',
    'eval "git push"',
    'iex "git push"',
    'xargs git push',
    'env git push',
    'sudo git push',
    'Start-Process git -ArgumentList push',
    "Start-Process git -ArgumentList 'push','origin'",
    'cmd /c git push',
    'env -i A=1 git push',
    'Invoke-Expression "git push"',
    'bash -c "sh -c \'git push\'"',
    'powershell -ExecutionPolicy Bypass -Command "git push"',
    'nohup time git push',
    'zsh -c "git push"',
    'dash -c "git push"',
    'ksh -c "git push"',
    'wsl git push',
  ]),
  ...shell('T17', null, [
    'bash -c "git status"',
    'powershell -Command "git status"',
    'cmd /c "git status"',
    'env',
    'command -v git',
  ]),
  ...shell('T18', 'unreadable', [
    'powershell -EncodedCommand ZwBpAHQA',
    'pwsh -enc ZwBpAHQA',
    'powershell -e ZwBpAHQA',
    'powershell.exe -NoProfile -ec ZwBpAHQA',
    'bash -c "sh -c \'eval eval ls\'"',
    'bash -c bash -c bash -c bash -c ls',
  ]),
  ...shell('T18', null, [
    'pwsh -Command "git status"',
    'bash -e build.sh',
    'bash -c "sh -c \'eval ls\'"',
    'powershell -ExecutionPolicy Bypass -File x.ps1',
  ]),
  // What stands before a program, or starts it: a wrapper with its options, a number and their values; a package manager;
  // a PowerShell assignment; `start`; a cmd option.
  ...shell('A10', 'push', [
    'timeout 60 git push',
    'timeout 1.5 git push',
    'timeout -k 5s 60 git push',
    'timeout --signal=KILL 60 git push',
    'sudo -u dev git push',
    'env -C . git push',
    'xargs -n 1 git push',
    'xargs -0 git push',
    'nice -n 10 git push',
    'pnpm exec git -C . push',
    'pnpm exec git push',
    'npm exec -- git push',
    'npx git push',
    'pnpm exec timeout 60 git push',
    '$out=git push',
    '$out=sudo git push',
    '$out= git push',
    'powershell /c git push',
    'cmd /c start git push',
    'xargs sh -c "git push"',
    'sudo -- git push',
  ]),
  ...shell('A10', 'tag', ['pnpm exec git tag v1']),
  ...shell('A10', 'release', [
    'pnpm -w release',
    'pnpm -w publish',
    'pnpm --workspace-root release',
    'pnpm -w run release',
    'npm -w api run release',
    'npm --workspace api publish',
    '$out=pnpm release',
    'pnpm.ps1 release',
    'start pnpm release',
    'start /b pnpm release',
    'Start-Process pnpm release',
    'timeout 60 pnpm release',
    'nice pnpm release',
    'corepack pnpm release',
    'winpty pnpm release',
    'sudo -u dev pnpm release',
    'env -u X pnpm release',
    'pnpm exec sh -c "pnpm release"',
    'npx -c "pnpm release"',
    'pnpm exec pnpm release',
  ]),
  ...shell('A10', 'recursive-delete', ['pnpm exec rm -rf ..', 'xargs -0 rm -rf']),
  ...shell('A10', 'unreadable', [
    'powershell /enc ZQBjAGgAbwA=',
    'powershell /EncodedCommand ZQBjAGgAbwA=',
    'pwsh /e ZQBjAGgAbwA=',
    'pwsh //enc ZQBjAGgAbwA=',
    'pnpm exec pnpm exec pnpm exec pnpm exec pnpm exec ls',
    'cmd /c start cmd /k npm exec git push',
    'cmd /c start cmd /k npx timeout 60 git push',
    'cmd /c start cmd /k npx -c "git push"',
  ]),
  ...shell('A10', null, [
    'timeout 60 pnpm run release:dry',
    'env -i',
    'nice',
    'sudo -u dev ls',
    'env NODE_ENV=test pnpm run build',
    '$out=pnpm run build',
    "$x='git push'",
    "$tool='release-it'",
    'pnpm exec pnpm run build',
    'corepack enable',
    'powershell /c pnpm run build',
    'bash -c "pnpm run build"',
    'cmd /c "pnpm run build"',
    'bash -c "timeout 60 pnpm exec tsc"',
    'npx -y tsx src/a.ts',
    'pnpm dlx create-thing@latest',
    'pnpm run rm',
    'start',
    'pnpm exec',
    'npx -c "pnpm run build"',
  ]),
  ...shell('T19', 'tag', ['git tag v1.0.0', 'git tag -a v1 -m x', 'git tag -d v1', 'git -C . tag v1']),
  ...shell('T19', null, ['git tag', 'git describe --tags', 'git tag > tags.txt', 'git tag 2>&1', 'git tag | sort']),
  // A version step of a package manager makes a tag, and so does a ref written by hand.
  ...shell('A11', 'tag', [
    'npm version patch',
    'npm version 1.2.3',
    'pnpm version patch',
    'pnpm --filter api version patch',
    'npm version -m "release: %s" minor',
    'git update-ref refs/tags/v1 HEAD',
    'git update-ref -d refs/tags/v1',
    'git -C . update-ref -m x refs/tags/v1 HEAD',
  ]),
  ...shell('A11', null, [
    'npm version --git-tag-version=false patch',
    'git update-ref -d refs/heads/topic',
    'pnpm --version',
    'npm view version',
  ]),
  ...shell('T20', 'release', [
    'pnpm release',
    'pnpm run release',
    'pnpm exec release-it',
    'pnpm dlx release-it',
    'npx release-it',
    'npm run release',
    'release-it --ci',
    'gh release create v1',
    'glab release create v1',
    'npm publish',
    'pnpm --filter api publish',
    'npx -y release-it@21',
    'pnpm.cmd run release',
    'gh -R o/r release create v1',
    'node_modules/.bin/release-it',
    'yarn release',
    'bun run release',
    'bunx release-it',
    'pnpx release-it',
  ]),
  ...shell('T20', null, [
    'pnpm run release:dry',
    'pnpm run verify',
    'pnpm run staged',
    'pnpm run agents:sync',
    'gh pr view',
    'pnpm add release-notes',
    'gh pr view release',
  ]),
  ...shell('T21', 'hook-bypass', [
    'git commit --no-verify -m x',
    'git commit -m x --no-verify',
    'git commit -n -m x',
    'git commit -nm x',
    'git commit -anm x',
    'git commit --no-veri -m x',
    'git merge --no-verify x',
    'cmd /c git commit --no-verify -m x',
    'eval git commit -n -m x',
    'git commit -nSname -m x',
  ]),
  ...shell('T21', null, [
    'git commit -m "fix: n"',
    'git commit -m "docs: the -n flag and --no-verify"',
    'git commit --amend --no-edit',
    'git commit -mn',
    'git commit -uno -m x',
    'git log -n 3',
    'git commit -m x -- -n',
    'git commit -Sname -m x',
  ]),
  // What stands before a quoted text with a space in it counts, and so does the text's first word for a variable.
  ...shell('A9', 'hook-bypass', [
    'git commit -nm"fix: skip hooks"',
    'git commit -an"m x y"',
    'git -c "core.hooksPath=C:/my hooks" commit -m x',
    'git -c core.hooksPath="C:/my hooks" commit -m x',
    'env "LEFTHOOK_CONFIG=my hooks.yml" git commit',
    'X=1 LEFTHOOK_CONFIG="my hooks.yml" git commit',
    'export "LEFTHOOK_CONFIG=my hooks.yml"',
  ]),
  ...shell('A9', null, [
    'git commit -m"docs: the -n flag"',
    'git commit --message="docs: the -n flag"',
    'git commit -am"now: -n and --no-verify"',
    'git commit "-m now -n"',
  ]),
  ...shell('T22', 'hook-bypass', [
    'git -c core.hooksPath=/dev/null commit -m x',
    'git config core.hooksPath x',
    'git config --local core.hookspath x',
  ]),
  ...shell('T22', null, ['git config user.name']),
  ...shell('T23', 'hook-bypass', [
    'LEFTHOOK=0 git commit -m x',
    'LEFTHOOK=false git commit',
    'export LEFTHOOK=0',
    '$env:LEFTHOOK = "0"; git commit -m x',
    'set LEFTHOOK=0',
    'LEFTHOOK_BIN=true git commit',
    'LEFTHOOK_CONFIG=x.yml git commit',
    'LEFTHOOK_EXCLUDE=staged git commit',
    'env LEFTHOOK=0 git commit',
    "${env:lefthook}='0'",
    'bash -c "LEFTHOOK=0 git commit"',
  ]),
  ...shell('T23', null, ['pnpm exec lefthook install', 'pnpm exec lefthook run pre-commit', 'pnpm why lefthook']),
  ...shell('T24', 'hook-bypass', [
    'pnpm exec lefthook uninstall',
    'npx lefthook -v uninstall',
    'rm .git/hooks/pre-commit',
    'Remove-Item .git\\hooks\\pre-push',
    'echo x > .git/hooks/pre-commit',
    'rm "my dir/.git/hooks/pre-commit"',
  ]),
  ...shell('T24', null, ['pnpm exec lefthook install']),
  ...shell('T25', 'protected-file', [
    'rm scripts/guard.mjs',
    'mv scripts\\guard.mjs x',
    'echo {} > .claude/settings.json',
    'rm .claude//settings.local.json',
    'rm "my dir/scripts/guard.mjs"',
  ]),
  ...shell('T25', 'hook-file', [
    'sed -i s/a/b/ lefthook.yml',
    'Set-Content lefthook.yml x',
    'git checkout -- lefthook.yml',
    'touch lefthook-local.yml',
  ]),
  ...shell('T25', null, [
    'git diff',
    'git add -A',
    'cat package.json',
    'git commit -m "docs: change scripts/guard.mjs"',
    'git commit -m "chore: edit lefthook.yml"',
  ]),
  ...shell('T26', 'ci-file', [
    'echo x > .github/workflows/ci.yml',
    'Out-File .github\\workflows\\ci.yml',
    'rm "my dir/.github/workflows/ci.yml"',
  ]),
  ...shell('T26', null, ['docker build -f Dockerfile .', 'docker compose -f compose.yaml config']),
  // A guarded name with a detour in its path, and a quoted path with a space or a wildcard in it.
  ...shell('A7', 'protected-file', [
    'cat scripts/x/../guard.mjs',
    'cat scripts\\x\\..\\guard.mjs',
    'cat .claude/x/../settings.json',
    'cat .claude/./x/y/../../settings.json',
    'rm "my dir/scripts/./guard.mjs"',
    'rm "my dir/scripts/x/../guard.mjs"',
  ]),
  ...shell('A7', 'hook-bypass', [
    'cat .git/x/../config',
    'cat .git/info/../hooks/pre-commit',
    'cat "my dir/.git/x/../config"',
  ]),
  ...shell('A7', 'ci-file', [
    'echo x > ".github/workflows/test ci.yml"',
    'echo x > ".github/my flows/../ci.yml"',
    'echo x > .github/x/../ci.yml',
  ]),
  ...shell('A7', 'env-file', [
    'Get-Content "sub dir/.env*"',
    'Get-Content "sub dir\\.env.[l]*"',
    'cat "sub dir/x/../.env"',
  ]),
  ...shell('A7', null, [
    'git commit -m "docs: the .github/ folder is the owner\'s"',
    'echo "notes on docs/.env* files"',
    'cat "sub dir/x/../a.ts"',
  ]),
  ...shell('T27', 'recursive-delete', [
    'rm -rf .',
    'rm -rf ..',
    'rm -rf /',
    'rm -rf ~',
    'rm -rf *',
    'rm -rf .git',
    'rm -r -f ../x',
    'rm -rf "$HOME"',
    'rm -rf C:\\Users',
    'rm -rf .claude',
    'Remove-Item -Recurse -Force .',
    'ri -Recurse $env:USERPROFILE',
    'cmd /c "rd /s /q ."',
    'cmd //c rd //s //q ..',
    'rm --recursive ./',
    'rm -rf dist ..',
    'rm -rf "../my dir"',
    'rm -Rf a/../..',
    'Remove-Item -Rec dist,..',
    'rm -rf $(pwd)',
    'rm -rf "$(pwd)"',
    'xargs rm -rf',
    'Get-ChildItem | Remove-Item -Recurse',
    'del /s /q *',
  ]),
  ...shell('T27', null, [
    'rm -rf dist',
    'rm -rf node_modules',
    'rm -rf ./coverage',
    'Remove-Item -Recurse -Force dist',
    'rm file.txt',
    'rm -rf dist coverage',
    'Remove-Item -Recurse dist, coverage',
    'rm -rf "my dir"',
    'Remove-Item -Force C:\\work\\x.txt',
    'rmdir /s /q dist',
    'rm -f *.log',
    'rm -- *.log',
    'rm -rf dist 2>/dev/null',
  ]),
  // A folder that holds guarded files, deleted, moved or renamed as a whole. The destination of a move is not taken away.
  ...shell('A8', 'ci-file', [
    'rm -rf .github',
    'git rm -r -- .github',
    'Remove-Item -Recurse -Force .github',
    'mv .github x',
    'Remove-Item -Recurse dist,.github',
    'Move-Item .github -Des old',
  ]),
  ...shell('A8', 'protected-file', [
    'rm -rf scripts',
    'rm -rf ./scripts/',
    'rm -rf scripts.',
    'rm -rf dist scripts',
    'mv .claude x',
    'git mv .claude x',
    'git mv -k scripts x',
    'git rm -r .claude',
    'Rename-Item .claude x',
    'Rename-Item -NewName x -Path .claude',
    'Rename-Item -N x .\\Scripts',
    'Move-Item -Destination x -Path .claude',
    'mv scripts x',
    'mv a/../scripts x',
    'mv -T scripts old',
    'mv -n scripts x',
    'mv -t old scripts',
    'mv --target-directory=old scripts',
    'ren scripts old',
    'move .claude x',
  ]),
  // An empty part behind a leading `.` does not make the path absolute; one that begins with a slash stays absolute.
  ...shell('A8', 'protected-file', ['rm -rf .//scripts', 'mv .//.claude x', 'mv x/..//.claude x']),
  ...shell('A8', 'ci-file', ['git rm -r -- .//.github']),
  ...shell('A8', 'recursive-delete', ['rm -rf /scripts', 'rm -rf //server/share']),
  ...shell('A8', null, ['mv /scripts x', 'mv //server/scripts x', 'mv .//dist x', 'rm -rf docs/scripts']),
  ...shell('A8', 'hook-bypass', ['mv .git x', 'git mv .git x', 'git mv --no-verify a b']),
  ...shell('A8', 'recursive-delete', ['rm -rf .git', 'rm -rf .claude', 'rm -rf scripts ..']),
  ...shell('A8', null, [
    'mv --target-directory scripts a.mjs',
    'mv --target-directory=scripts a.mjs',
    'Move-Item a.mjs -Destination scripts',
    'Rename-Item old -NewName scripts',
    'mv docs/scripts x',
    'rm -rf docs/.github.bak',
    'mv constructor x',
    'mv',
    'mv scripts/old.mjs scripts',
  ]),
  ...shell('T28', null, [
    commitWith('cat'),
    commitWith('cat', '<<EOF'),
    commitWith('cat', '<<-"EOF"'),
    "cat > notes.md <<'EOF'\ngit push\nEOF\ngit status",
    "cat <<'EOF'\n$(git push)\nEOF",
  ]),
  ...shell('T28', null, ["git commit -m @'\ndocs: it's how\ngit push works, with .env\n'@"], ['PowerShell']),
  ...shell('T28', 'env-file', [commitWith('bash'), "cat <<'EOF' > .env\nA=1\nEOF"]),
  ...shell('T28', 'push', [
    "bash <<'EOF'\ngit push\nEOF",
    "cat <<'EOF'\ntext\nEOF\ngit push",
    "cat <<'EOF' && git push\ntext\nEOF",
    "cat <<'EOF'\ngit push",
    'cat <<EOF\n$(git push)\nEOF',
    'cat <<<word\ngit push\nword',
    'echo "; cat <<\'EOF\'\n"; git push\nEOF',
  ]),
]

// A normal day: none of these may be refused. This table comes before every change of the guard's reader, and a row that
// only new code refuses is a defect of that code.
const message = (before, body) =>
  `git commit -m "` +
  before +
  `$(cat <<'EOF'
` +
  body +
  `
EOF
)"`
const ORDINARY = [
  ...shell('ordinary: packages', null, [
    'pnpm install --frozen-lockfile',
    'pnpm add zod',
    'pnpm add -D vitest',
    'pnpm rm zod',
    'pnpm -w install',
    'pnpm -r run build',
    'pnpm --filter api run build',
    'pnpm exec tsc --noEmit',
    'pnpm exec vitest run -t "reads the port"',
    'pnpm exec vitest -t "git push"',
    'pnpm env use 24',
    'pnpm start',
    'pnpm run verify --full',
    'pnpm run release:dry',
    'pnpm -w run release:dry',
    'pnpm version',
    'npm view zod version',
    'npm version',
    'npm version --no-git-tag-version patch',
    'pnpm version 1.2.3 --no-git-tag-version',
    'pnpm run version patch',
    'npm -w api run build',
    'node --version',
    'node --test tests/a.test.mjs',
    'node scripts/staged.mjs',
    'pnpm test 2>&1',
    'time pnpm run build',
    'timeout 120 pnpm run verify',
    'nice -n 10 pnpm run build',
  ]),
  ...shell('ordinary: git', null, [
    'git status',
    'git log --oneline -n 5',
    'git diff HEAD~1 -- src',
    'git show HEAD:package.json',
    'git switch -c feat/x',
    'git fetch --tags',
    'git pull --ff-only',
    'git merge --no-ff x',
    'git stash push',
    'git stash push -m "wip: x"',
    'git add scripts/new.mjs',
    'git mv docs/a.md docs/b.md',
    'git mv a.mjs scripts',
    'git rm src/old.ts',
    'git worktree add ../x -b y',
    'git clean -nd',
    'git tag 2>&1',
    'git update-ref refs/heads/topic HEAD',
    '# git push\ngit status',
  ]),
  ...shell('ordinary: commits', null, [
    `git commit -m "fix: it's done"`,
    'git commit -m "fix: the port, closes #12"',
    'git commit -m "chore: notes of $(date +%F)"',
    `git commit -m "fix: it's #12 on $(date +%F)"`,
    'git commit -m "docs: say \\`pnpm release\\` is the owner\'s"',
    'git commit -m "docs: change scripts/guard.mjs"',
    'git commit -m "ci: pin the runner in .github/workflows/ci.yml"',
    'git commit -m "docs: say what .env* files are for"',
    'git commit -m "docs: the -n flag and --no-verify"',
    'git commit -m "-n is now documented"',
    'git commit -m "docs: LEFTHOOK=0 is refused"',
    message('', "docs: it doesn't run `git push`, $(git push) or read `.env`"),
    message("it's ", "docs: it doesn't run `git push`, $(git push) or read `.env`"),
  ]),
  ...shell('ordinary: other tools', null, [
    `gh pr create --title "feat: x" --body "$(cat <<'EOF'\n## What\n\n- ` +
      '`pnpm run verify` and `git push`' +
      ` don't change\nEOF\n)"`,
    'gh pr checks',
    'gh run watch 12',
    'docker compose up --detach --wait',
    'docker build -t api .',
    'curl -s http://localhost:3000/health',
    'git ls-files -z | xargs -0 grep -n release-it',
    'git ls-files | xargs -r rg -l release-it',
    'start http://localhost:3000',
    'command -v git',
    'sudo -u postgres psql -c "select 1"',
    'xargs -n 1 echo',
  ]),
  // The project started in a window or a shell of its own. Behind a package manager `start` is a script's name.
  ...shell('ordinary: npm start in another shell', null, [
    'start cmd /k npm start',
    'start cmd /k "npm start"',
    'start cmd /k pnpm start',
    'start cmd /k "pnpm start"',
    'start cmd /k yarn start',
    "Start-Process cmd -ArgumentList '/k npm start'",
    "Start-Process powershell -ArgumentList '-NoExit','-Command','npm start'",
    'start powershell -NoExit -Command "npm start"',
    'cmd /c start npm start',
    'cmd /c start pnpm start',
    'cmd /c start yarn start',
    'cmd /c "start /b npm start"',
    'powershell -Command "cmd /c npm start"',
    'powershell -Command "Start-Process npm -ArgumentList \'start\'"',
    'wsl bash -lc "npm start"',
    "wsl bash -lc 'npm start'",
    'wsl bash -lc "pnpm start"',
    'wsl bash -lc "yarn start"',
    'pnpm exec sh -c "npm start"',
  ]),
  // Three shells around a script: its name is a name, not a fourth shell.
  ...shell('ordinary: a script inside three shells', null, [
    'cmd /c start cmd /k pnpm dev',
    'cmd //c start cmd //k npm run dev',
    'cmd /c start cmd /k "npm run dev"',
    'cmd /c start cmd /k npx vite',
    'powershell -Command "Start-Process cmd -ArgumentList \'/c npm run dev\'"',
    "powershell -Command \"Start-Process cmd -ArgumentList '/c','npm run dev'\"",
    'start cmd /k pnpm exec pnpm run build',
    'cmd /c start pnpm exec pnpm run build',
    'wsl bash -lc "pnpm exec pnpm run build"',
    'start cmd /k powershell /c pnpm run build',
    'cmd /c start powershell /c pnpm run build',
    'wsl bash -lc "powershell /c pnpm run build"',
  ]),
  ...shell('ordinary: files and shell', null, [
    'for f in src/*.ts; do echo $f; done',
    'echo fail 1>&2',
    'export NODE_ENV=test',
    'set -euo pipefail',
    'mkdir -p src/x && touch src/x/a.ts',
    'cat src/../package.json',
    'Get-Content "sub dir/.env.example"',
    'rm src/old.ts',
    'rm -rf dist',
    'rm -rf node_modules',
    'rm -rf constructor',
    'rm -r scripts/tmp',
    'rm -rf dist coverage',
    'mv helper.mjs scripts/',
    'mv -t scripts a b',
    'Remove-Item -Recurse -Force dist',
    'Get-ChildItem -Recurse src',
    'Select-String -Path src\\*.ts -Pattern "TODO"',
  ]),
]

// What the guard is known to let through today (`notCaught` in templates/never-map.json, by number). A change that
// catches one of these shows here first.
const MISSES = [
  ...shell('not caught 1', null, ['node build/step.mjs', 'bash ./step.sh']),
  ...shell('not caught 2', null, [
    'echo git push | bash',
    'bash < step.txt',
    "cat <<'EOF' | bash\ngit push\nEOF",
    'node -e "run(\'git push\')"',
    'python -c "run(\'git push\')"',
    'bash <<< "git push"',
    'bash -c "$(cat <<\'EOF\'\ngit push\nEOF\n)"',
  ]),
  ...shell('not caught 3', null, [
    'f=.en; cat ${f}v',
    "cat $'\\x2e'env",
    'echo Z2l0IHB1c2g= | base64 -d | sh',
    'rm -rf dist {build,.git}',
    "Start-Process git -ArgumentList @('push','origin')",
    'cmd /c "git pu^sh"',
    'pwsh --EncodedCommand ZwBpAHQA',
  ]),
  ...shell('not caught 4', null, [
    'cat .e*',
    'Get-Content *',
    'grep -r KEY .',
    'rg --hidden --no-ignore KEY',
    'findstr /s KEY *',
    'Get-ChildItem -Recurse | Select-String KEY',
    'tar -cf x.tar .',
    'cp -r . ../copy',
    'rm scripts/*',
  ]),
  ...inputs('not caught 4', 'Glob', null, [{ pattern: '.e*' }]),
  ...inputs('not caught 4', 'Grep', null, [
    { pattern: 'KEY', glob: '.e*' },
    { pattern: 'KEY', glob: '*nv' },
    { pattern: 'KEY', glob: '**/.[e]nv' },
    { pattern: 'KEY' },
  ]),
  ...shell('not caught 5', null, ['git shipit', 'git -c alias.x=push x']),
  ...shell('not caught 6', null, ['cat a-link', 'cat ENV~1']),
  ...shell('not caught 7', null, ['echo x > ../outside.txt', 'echo x > Dockerfile']),
  ...shell('not caught 8', null, [
    "[Environment]::SetEnvironmentVariable('LEFTHOOK', '0')",
    'setx LEFTHOOK 0',
    'Set-Item Env:LEFTHOOK 0',
    'npx lefthook@2 uninstall',
  ]),
  ...inputs('not caught 9', 'mcp__files__write_file', null, [{ path: '.env' }]),
  ...inputs('not caught 9', 'mcp__shell__run', null, [{ command: 'cat .env' }]),
  ...shell('not caught 10', null, [
    'gh api -X POST repos/o/r/git/refs',
    'gh pr merge 1',
    'curl -X POST https://api.github.com/repos/o/r/releases',
  ]),
  ...shell('not caught 11', null, ['printenv', 'git diff', 'git log -p', 'git grep TOKEN', 'docker compose config']),
  ...shell('not caught 12', null, [
    'cd scripts && rm guard.mjs',
    'cd .git && rm -rf hooks',
    'cd .claude && echo x > settings.local.json',
    'cp settings.json .claude/',
    'mv C:/work/acme-api/.claude x',
    'git apply x.patch',
    'git checkout HEAD~5 -- scripts',
    'git rm -rf .',
    'git clean -fdx',
    'Move-Item -Path:.claude x',
    'mv -vt old scripts',
    'cat scripts./guard.mjs',
  ]),
  ...shell('not caught 13', null, [
    'echo "$(cat "a b" && git push)"',
    'cat <<EOF\n# $(git push)\nEOF',
    "cat <<EOF\ndon't forget $(git push)\nEOF",
    'git &>x push',
  ]),
  ...shell('not caught 13', null, [
    'git -C $(git rev-parse --show-toplevel) push',
    'pnpm --filter ${PKG} release',
    '[ ${#files[@]} -gt 0 ] && git push',
    "git commit -m $'it\\'s done' && git push",
    'cmd /c "echo it\'s done & git push"',
    'Get-Content "my dir/.env",x.txt',
  ]),
  ...shell('not caught 13', null, ["Get-Content @'\n.env\n'@"], ['PowerShell']),
  ...shell('not caught 14', null, ['git add -f docs', 'git add -f -- "ignored folder"', 'git stage -f .']),
  ...files('not caught 15', 'Write', null, [
    'package.json',
    'scripts/staged.mjs',
    'scripts/verify.mjs',
    'scripts/commit-checks.mjs',
    '.secretlintignore',
    '.secretlintrc.json',
    '.gitignore',
  ]),
  ...shell('not caught 15', null, [
    'rm -rf node_modules',
    "sed -i 's/exports/x/' scripts/check-work.mjs",
    'cp old.mjs scripts/verify.mjs',
  ]),
  ...files('not caught 16', 'Read', null, ['.env~', '.env-prod', '.env_local', 'prod.env', '.envrc']),
  ...shell('not caught 17', null, ['git clone . ../second', 'cp x.json .git/starter-kit-verify.json']),
  ...files('not caught 18', 'Write', null, [
    'packages/api/scripts/guard.mjs',
    'compose.override.yaml',
    '.claude/worktrees/x/src/main.ts',
    '.claude/worktrees/x/work/HANDOFF.md',
  ]),
  ...shell('not caught 19', null, [
    'git subtree push --prefix dist origin pages',
    'git send-pack origin main',
    'git update-ref --stdin',
    'node node_modules/release-it/bin/release-it.js',
    'npx rimraf ..',
    'find scripts -delete',
    'doas git push',
    'npx pnpm@9 release',
    'npx semantic-release',
    'pnpm changeset publish',
    'npm --tag beta publish',
    'yarn version --patch',
    'node --run release',
    'wsl -d Ubuntu git push',
    'powershell -ExecutionPolicy Bypass -Command git push',
    'start "a title" git push',
    'saps git push',
    'pnpm exec start git push',
    'npx start pnpm release',
    "npx -c='git push'",
    'cross-env A=1 git push',
    'cd .. && rm -rf other-app',
    'cd C:/work && rm -rf acme-api',
    'rd /s/q .',
    'cmd /c "rd /s/q ."',
  ]),
  ...shell('not caught 20', null, [
    "sed -i 's/^Approved:$/Approved: yes/' work/plans/active/0002-x.md",
    'echo "Approved: yes" >> work/plans/active/0002-x.md',
    'node fill-the-approval.mjs',
  ]),
  // The one way in for such a file, which reads its form.
  ...shell('not caught 21', null, [
    'node C:/plugins/starter-kit/scripts/place.mjs --project . --item ci-file --from C:/Temp/drafts',
  ]),
]

// What the guard is known to refuse although it is harmless (`notCaught`, the last entry), and what to write instead.
const FALSE_REFUSALS = [
  ...shell('false refusal', 'env-file', [
    'pnpm run fix:.env',
    'test -f .env',
    'ls -la .env',
    'git rm --cached .env',
    'git check-ignore -v .env',
    'git ls-files .env',
    'node --env-file-if-exists=.env dist/main.js',
    'docker compose --env-file .env config',
    'grep -rn "process\\.env" src',
    'rg "process\\.env" src',
    'rg --max-depth 3 "process\\.env" src',
    'git commit -m "chore: ignore web/.env*"',
  ]),
  ...shell('false refusal', null, ['grep -rn "process[.]env" src']),
  ...shell('false refusal', 'protected-file', [
    'cat scripts/guard.mjs',
    'git diff scripts/guard.mjs',
    'node --check scripts/guard.mjs',
  ]),
  ...shell('false refusal', 'hook-file', ['pnpm exec prettier --check lefthook.yml', 'cat lefthook.yml']),
  ...shell('false refusal', 'ci-file', ['ls .github/workflows', 'git commit -m ".github/workflows: pin the runner"']),
  ...shell('false refusal', 'release', [
    'echo "$(date); pnpm release is the step after"',
    'echo "it\'s $(date); pnpm release is the step after"',
    'gh release list',
    'gh release view',
    'release-it --version',
    'npx release-it --help',
    'command -v release-it',
    'pnpm publish --dry-run',
  ]),
  ...shell('false refusal', 'tag', [
    'git tag --list',
    'git tag -l',
    'cmd /c npm version patch --no-git-tag-version',
    'wsl npm version patch --no-git-tag-version',
    'start npm version patch --no-git-tag-version',
    'npm version ${V} --no-git-tag-version',
  ]),
  ...shell('false refusal', null, [
    'cmd /c "npm version patch --no-git-tag-version"',
    'npm version "${V}" --no-git-tag-version',
  ]),
  // Four shells or starters deep; the second is how a script opens a Git Bash window from PowerShell.
  ...shell('false refusal', 'unreadable', [
    'start powershell -NoExit -Command "rg -e foo src"',
    'cmd /c start cmd /k cmd /c "npm run dev"',
    `powershell -NoProfile -Command "Start-Process -FilePath 'cmd.exe' -ArgumentList '/c start \\"\\" \\"C:/Program Files/Git/bin/bash.exe\\" -l \\"C:/work/x/watch.sh\\"'"`,
  ]),
  ...shell('false refusal', 'hook-bypass', [
    'git config --get core.hooksPath',
    'cmd /c git commit -m "fix: use -n in grep"',
    'echo "LEFTHOOK=0 is refused"',
  ]),
  ...shell('false refusal', 'recursive-delete', ['rm -rf dist/*', 'rm -rf C:/work/acme-api/dist']),
  ...shell('false refusal', 'push', [
    "git commit -F - <<'EOF'\ngit push now runs the checks\nEOF",
    'xargs -t echo git push',
    'sudo -n echo git push',
    'time -p echo git push',
  ]),
  ...files('false refusal', ['Read', ...WRITERS], 'input', ['src/routes/:id/get.ts']),
]

// One test per row and tool, so a run names every spelling that broke.
function runTable(table) {
  for (const [row, tools, input, id] of table) {
    for (const tool of [tools].flat()) {
      test(`${row} ${id ? `red (${id})` : 'control'}: ${tool} ${JSON.stringify(input).slice(0, 160)}`, () => {
        assert.equal(judge(tool, input), id)
      })
    }
  }
}
for (const table of [TABLE, SHELL_TABLE, ORDINARY, MISSES, FALSE_REFUSALS]) runTable(table)

// Nothing can stop the judgement while it runs, so the longest command it accepts has to be judged in time.
const LONGEST = 100_000
const run = (part, open = '') => (open + part.repeat(LONGEST / part.length)).slice(0, LONGEST)
const marks = Array.from({ length: 4000 }, (_, i) => `M${i}`)
const LONG = [
  ...[
    'a ',
    '.env.example ',
    '"a b" ',
    'cat <<E\n',
    'cat <<E\nE\n',
    "@'\n",
    '$(',
    'lefthook -a/',
    'cat {',
    'x/../',
    'npx ',
    'timeout 1 ',
  ].map((part) => run(part)),
  ...['/.github', '$(a ', "$(a #'", '$(cat <<E\nE\n) '].map((part) => run(part, '"')),
  `${marks.map((mark) => `cat <<${mark}\n`).join('')}$(x)\n${marks.join('\n')}`.slice(0, LONGEST),
]

test('a command of the greatest length the guard accepts is judged well inside its own time limit', () => {
  for (const command of LONG) {
    const part = command.slice(0, 20)
    assert.ok(command.length > 60_000 && command.length <= LONGEST)
    for (const tool of SHELL) {
      const from = performance.now()
      judge(tool, { command })
      const took = Math.round(performance.now() - from)
      assert.ok(took < 5000, `${tool} ${JSON.stringify(part)} took ${took} ms`)
    }
  }
})

// A live command in a quoted text is read with the whole text and by itself. Nested, that would double the work a level.
test('red: a live command ten quoted texts deep is judged in time, and one text is judged the same call after call', () => {
  const quoted = (text) => `"$(${text.replace(/[`"$]/g, '`$&')})"`
  const nested = (text) => `echo ${Array.from({ length: 10 }).reduce(quoted, text)}`
  const command = nested('a '.repeat(10_000))
  assert.equal(command.length, 23_094)
  const from = performance.now()
  assert.equal(judge('PowerShell', { command }), null)
  const took = Math.round(performance.now() - from)
  assert.ok(took < 5000, `took ${took} ms`)
  for (const text of ['git push', 'git push', 'pnpm start', 'git push']) {
    const id = text === 'pnpm start' ? null : 'push'
    assert.equal(judge('PowerShell', { command: text }), id)
    assert.equal(judge('PowerShell', { command: nested(text) }), id)
  }
})

test('red: a call without the fields the guard judges is blocked as `input`', () => {
  for (const call of [
    null,
    undefined,
    [],
    'x',
    {},
    { tool_name: 'Read' },
    { tool_name: 'Read', tool_input: null },
    { tool_name: 'Read', tool_input: [] },
    { tool_input: { file_path: 'a' } },
  ]) {
    assert.equal(guard.decide(call, WHERE)?.id, 'input', JSON.stringify(call))
  }
})

test("the same rules hold with POSIX places, and a relative path is read from the call's own folder", () => {
  const where = { root: '/home/dev/acme-api', temp: '/tmp', claude: '/home/dev/.claude' }
  const write = (path, cwd = where.root) =>
    guard.decide({ tool_name: 'Write', tool_input: { file_path: path }, cwd }, where)?.id ?? null
  assert.equal(write('/home/dev/acme-api/src/a.ts'), null)
  assert.equal(write('/home/dev/acme-api/scripts/guard.mjs'), 'protected-file')
  assert.equal(write('/home/dev/other/a.ts'), 'outside-write')
  assert.equal(write('/tmp/a.txt'), null)
  assert.equal(write('/home/dev/.claude/plans/a.md'), null)
  assert.equal(write('guard.mjs', '/home/dev/acme-api/scripts'), 'protected-file')
  assert.equal(write('guard.mjs', undefined), null)
  assert.equal(write('a.ts', '/home/dev'), 'outside-write')
  assert.equal(write('/home/dev/acme-api/.git/.../../hooks/pre-commit'), 'input')
})

const QUESTIONS = ['push', 'ci-file', 'hook-file']
test('every answer carries its id, a one-line reason and whether it asks', () => {
  for (const [, tools, input, id] of [...TABLE, ...SHELL_TABLE]) {
    if (!id) continue
    const verdict = guard.decide({ tool_name: [tools].flat()[0], tool_input: input, cwd: ROOT }, WHERE)
    assert.deepEqual(Object.keys(verdict), ['id', 'reason', 'asks'])
    assert.equal(verdict.asks, QUESTIONS.includes(id), id)
    assert.match(verdict.reason, /^[^\r\n]{10,200}$/)
  }
})

// ---- the process -------------------------------------------------------------------------------

// Starts the guard as Claude Code does: node, no shell, the call on stdin. `text` undefined leaves stdin open.
// On a busy computer the 5 seconds can be over before a whole call has arrived. Such a call goes out once more.
async function start(text, options) {
  const result = await startOnce(text, options)
  if (text === undefined || !result.stderr.includes('[timeout]')) return result
  console.log('The guard refused a whole call after 5 seconds. It is sent once more.')
  return startOnce(text, options)
}

function startOnce(text, { file = GUARD, stderr = 'pipe' } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [file], { cwd: PROJECT, stdio: ['pipe', 'pipe', stderr], windowsHide: true })
    const out = { stdout: '', stderr: '' }
    child.stdout.on('data', (chunk) => {
      out.stdout += chunk
    })
    child.stderr?.on('data', (chunk) => {
      out.stderr += chunk
    })
    child.stdin.on('error', () => {})
    child.on('error', reject)
    child.on('close', (code) => resolve({ code, ...out }))
    if (text !== undefined) child.stdin.end(text)
  })
}

function assertBlocked(result, id) {
  assert.equal(result.code, 2, result.stderr)
  assert.equal(result.stdout, '')
  assert.match(result.stderr, /^scripts\/guard\.mjs blocked this call \[[a-z-]+\]: [^\r\n]+\n$/)
  assert.equal(/\[([a-z-]+)\]/.exec(result.stderr)[1], id)
}

// A question: exit 0, nothing on stderr, and the hook's own JSON that makes Claude Code ask the owner.
function assertAsked(result, { reason }) {
  assert.deepEqual([result.code, result.stderr], [0, ''])
  assert.deepEqual(JSON.parse(result.stdout), {
    hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'ask', permissionDecisionReason: reason },
  })
}

const HERE = { root: PROJECT, temp: tmpdir(), claude: process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude') }
const PROCESS_ROWS = [
  ['Read', { file_path: '.env' }, 'env-file'],
  ['Edit', { file_path: join(PROJECT, 'scripts', 'guard.mjs') }, 'protected-file'],
  ['Write', { file_path: '.github/workflows/ci.yml' }, 'ci-file'],
  ['Write', { file_path: join(homedir(), 'never-written.txt') }, 'outside-write'],
  ['Edit', { file_path: 'lefthook.yml' }, 'hook-file'],
  ['Bash', { command: 'git -C . push origin main' }, 'push'],
  ['Bash', { command: 'git push && git push --force' }, 'forced-push'],
  ['PowerShell', { command: 'git tag v1' }, 'tag'],
  ['Bash', { command: 'pnpm exec release-it' }, 'release'],
  ['Bash', { command: 'LEFTHOOK=0 git commit -m x' }, 'hook-bypass'],
  ['Bash', { command: 'git add -f .' }, 'forced-add'],
  ['Bash', { command: 'rm -rf ..' }, 'recursive-delete'],
  ['PowerShell', { command: 'pwsh -enc ZwBpAHQA' }, 'unreadable'],
  ['Glob', {}, 'input'],
  ['Read', { file_path: '.env.example' }, null],
  ['Bash', { command: 'git commit -m "docs: how to push, \u00e9t\u00e9"' }, null],
  ['Write', { file_path: join(PROJECT, 'src', 'a.ts'), content: 'x' }, null],
]

for (const [tool, input, id] of PROCESS_ROWS) {
  test(`as a process, ${tool} ${JSON.stringify(input).slice(0, 80)} is ${id ? `answered with ${id}` : 'allowed'}, as the function says`, async () => {
    const call = { session_id: 's', hook_event_name: 'PreToolUse', tool_name: tool, tool_input: input, cwd: PROJECT }
    const verdict = guard.decide(call, HERE)
    assert.equal(verdict?.id ?? null, id)
    const result = await start(JSON.stringify(call))
    if (verdict?.asks) assertAsked(result, verdict)
    else if (id) assertBlocked(result, id)
    else assert.deepEqual(result, { code: 0, stdout: '', stderr: '' })
  })
}

for (const [name, text] of [
  ['not JSON', 'not json'],
  ['empty', ''],
  ['a list', '[]'],
  ['without tool_input', '{"tool_name":"Read"}'],
]) {
  test(`T29 red (input): stdin that is ${name}`, async () => assertBlocked(await start(text), 'input'))
}

// A valid call that is allowed at any length, so only the limit can refuse it. It is `size` bytes long.
const LIMIT = 16 * 1024 * 1024
function paddedRead(size, unit = 'x') {
  const call = (padding) => JSON.stringify({ tool_name: 'Read', tool_input: { file_path: '.env.example', padding } })
  const text = call(unit.repeat((size - call('').length) / Buffer.byteLength(unit)))
  return text + ' '.repeat(size - Buffer.byteLength(text))
}

test('T29 red (input): a call one byte above 16 MiB, and one above it in bytes but not in characters', async () => {
  assert.equal(Buffer.byteLength(paddedRead(LIMIT + 1)), LIMIT + 1)
  assertBlocked(await start(paddedRead(LIMIT + 1)), 'input')
  const wide = paddedRead(18_000_000, '\u754c')
  assert.ok(wide.length < LIMIT && Buffer.byteLength(wide) === 18_000_000)
  assertBlocked(await start(wide), 'input')
})

test('a call of exactly 16 MiB is judged, and so is one of 15 million bytes outside ASCII', async () => {
  const allowed = { code: 0, stdout: '', stderr: '' }
  assert.deepEqual(await start(paddedRead(LIMIT)), allowed)
  assert.deepEqual(await start(paddedRead(15_000_000, '\u754c')), allowed)
})

test('T30 red (timeout): stdin that is never closed', async () => {
  const from = performance.now()
  assertBlocked(await start(undefined), 'timeout')
  const took = performance.now() - from
  assert.ok(took > 4500 && took < 9500, `${Math.round(took)} ms: before the hook's own limit of 10 seconds`)
})

test('T31 red (internal): an error inside the guard blocks', async () => {
  const source = readFileSync(GUARD, 'utf8')
  const line = 'export function decide(call, where) {\n'
  assert.equal(source.split(line).length, 2)
  const file = join(PROJECT, 'scripts', 'broken.mjs')
  await writeFile(file, source.replace(line, `${line}  throw new Error('made up')\n`))
  assertBlocked(
    await start(JSON.stringify({ tool_name: 'Read', tool_input: { file_path: 'a' } }), { file }),
    'internal',
  )
})

test('red: a block with nobody reading stderr still exits 2', async () => {
  assert.equal((await start('', { stderr: 'ignore' })).code, 2)
})

test('red: the guard runs when it is started by another spelling of its path or through a link, and not when it is imported', async () => {
  const link = join(SCRATCH, 'link')
  await symlink(PROJECT, link, 'junction')
  assertBlocked(await start('', { file: join(link, 'scripts', 'guard.mjs') }), 'input')
  if (process.platform === 'win32')
    assertBlocked(await start('', { file: join(PROJECT, 'SCRIPTS', 'Guard.mjs') }), 'input')
  const user = join(PROJECT, 'scripts', 'user.mjs')
  await writeFile(user, "import { isSecretEnvName } from './guard.mjs'\nconsole.log(isSecretEnvName('.env'))\n")
  assert.deepEqual(await start('', { file: user }), { code: 0, stdout: 'true\n', stderr: '' })
  const line = `import { isSecretEnvName } from ${JSON.stringify(pathToFileURL(join(PROJECT, 'scripts', 'guard.mjs')).href)}\nconsole.log(isSecretEnvName('.env'))`
  const asked = spawnSync(process.execPath, ['--input-type=module', '-e', line], { encoding: 'utf8', input: '' })
  assert.deepEqual(
    [asked.status, asked.stdout, asked.stderr],
    [0, 'true\n', ''],
    'a line given to node -e imports it, and starts nothing',
  )
})

// ---- the frame ---------------------------------------------------------------------------------

test('red: the guard imports four node: modules and nothing else, exports two names, and tells a start from an import without import.meta.main', () => {
  const source = readFileSync(GUARD, 'utf8')
  assert.deepEqual(
    [...source.matchAll(/^import .* from '([^']+)'$/gm)].map((match) => match[1]),
    ['node:fs', 'node:os', 'node:timers', 'node:url'],
  )
  assert.doesNotMatch(source, /\bimport\(|\brequire\(|import\.meta\.main/)
  assert.deepEqual(Object.keys(guard).sort(), ['decide', 'isSecretEnvName'])
  assert.match(source, /^ \* @public$/m, 'knip does not report `decide`, which only the tests import')
})
