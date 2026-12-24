#!/usr/bin/env node
// The project's own guard. Claude Code starts this file for the calls its hook in .claude/settings.json names, and
// hands it the call as JSON on stdin. Exit 0 allows the call; exit 2 blocks it, with one line on stderr that says why.
// A push and a change to the checks around the code are not blocked: Claude Code then asks the owner (see ASKS). A rule
// in the same settings file may answer a call first, and then this file is not asked; it is here for the spellings a
// rule cannot catch. Its tests are in scripts/test/.
//
// scripts/staged.mjs and scripts/verify.mjs use this file's name test for `.env` files, so the file stays even where
// Claude Code is not used. It comes from the zhioua-os starter base.
import { readFileSync, realpathSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { clearTimeout, setTimeout } from 'node:timers'
import { fileURLToPath } from 'node:url'

const FILE = fileURLToPath(import.meta.url)

const REASONS = {
  'env-file': 'it names a `.env` file; `.env.example` is the only one an agent may open',
  'protected-file':
    'it names a file only the owner changes, or the folder that holds it: the Claude Code settings or this guard',
  'outside-write': 'it writes outside this project',
  'forced-push': 'it forces a push, deletes a branch on GitHub or pushes every ref, which only the owner does',
  tag: 'it creates, moves, deletes or pushes a git tag, which only the owner does',
  release: 'it runs a release, which only the owner does',
  'hook-bypass': 'it skips, changes or switches off the git hooks',
  'forced-add': 'it force-adds more than a named file, so ignored files would be committed; name each file',
  'recursive-delete': 'it deletes a folder tree that is not a plain folder inside this project',
  unreadable: 'this guard cannot read what it runs; write the command out',
  input: 'the call is not one this guard can read',
  timeout: 'no whole call arrived within 5 seconds',
  internal: 'this guard failed, and a call it cannot judge does not pass',
  push: 'This pushes to GitHub, where the repository is public. Say yes only if you want that now.',
  'ci-file': 'This names a file under .github/: the check that GitHub runs. Say yes only if you want that touched.',
  'hook-file': 'This names the git hooks file (lefthook). Say yes only if you want that touched.',
}
// These do not block: Claude Code asks the owner, and shows the reason. What blocks always wins over what asks.
const ASKS = new Set(['push', 'ci-file', 'hook-file'])
const TIME_LIMIT = 5000
const INPUT_LIMIT = 16 * 1024 * 1024
const COMMAND_LIMIT = 100_000
const WRITERS = ['Edit', 'Write', 'MultiEdit', 'NotebookEdit']
const SETTINGS = ['.claude/settings.json', '.claude/settings.local.json', 'scripts/guard.mjs']
const HOOK_CONFIG = /^\.?lefthook(?:-local)?\.(?:ya?ml|jsonc?|toml)$/

// ---- paths -------------------------------------------------------------------------------------

// True for `.env` and every `.env.<name>`, in any letter case, in any folder. Exactly `.env.example` is not secret.
export function isSecretEnvName(path) {
  const name = path.split(/[\\/]/).at(-1)
  if (name === '.env.example') return false
  const lower = name.toLowerCase()
  return lower === '.env' || lower.startsWith('.env.')
}

const slashed = (text) => text.replaceAll('\\', '/')

// A path as the system walks it: no empty part, no `.`, and each `name/..` gone.
function tidied(path) {
  const out = []
  for (const [at, part] of path.split('/').entries()) {
    if (part === '..' && out.length > 0 && !['', '..'].includes(out.at(-1))) out.pop()
    else if (part !== '.' && (part !== '' || at === 0)) out.push(part)
  }
  return out.join('/')
}

// The name Windows opens for one path segment: `.env.`, `.env ` and `.env::$DATA` all open `.env`.
const opened = (segment) => segment.split(':')[0].replace(/(?<![. ])[. ]+$/, '')

// `path` as absolute segments, by text alone: no file is read and no link is followed.
function segmentsOf(path, base) {
  let text = slashed(path.trim())
  const drive = /^[a-z]:(?!\/)/i.exec(text)?.[0]
  // `C:name` starts from the folder that drive stands in, which is `base` when it is the same drive.
  if (drive) text = base.toLowerCase().startsWith(drive.toLowerCase()) ? text.slice(2) : `${drive}/${text.slice(2)}`
  if (!/^(?:[a-z]:)?\/|^~(?:\/|$)/i.test(text)) text = `${slashed(base)}/${text}`
  const segments = tidied(text).split('/')
  return segments.map((name) => (/^[a-z]:$/i.test(name) ? name : opened(name))).filter((name) => name !== '')
}

// A segment such as `...`, ` ` or `:x` leaves no name to open: what a `..` behind it takes away is not known.
const UNCLEAR = /(?:^(?:[a-z]:)?|\/)(?!\.{0,2}(?:\/|$))[. ]*(?::[^/]*)?(?:\/|$)/i

const joined = (segments) => segments.join('/').toLowerCase()

// The path of `segments` inside the folder `dir`, in lower case; null when it is not inside.
function inside(segments, dir) {
  const [path, folder] = [joined(segments), joined(segmentsOf(dir, dir))]
  if (path === folder) return ''
  return path.startsWith(`${folder}/`) ? path.slice(folder.length + 1) : null
}

const COPY = /^\.claude\/worktrees\/[^/]+\//

// ---- the tools ---------------------------------------------------------------------------------

function judgeFile(tool, input, base, where) {
  const paths = [input.file_path, input.notebook_path].filter((value) => typeof value === 'string' && value !== '')
  return paths.length === 0 ? 'input' : firstId(paths, (path) => judgePath(tool, path, base, where))
}

function judgePath(tool, path, base, where) {
  if (UNCLEAR.test(slashed(path.trim()))) return 'input'
  const segments = segmentsOf(path, base)
  if (isSecretEnvName(segments.at(-1) ?? '')) return 'env-file'
  if (!WRITERS.includes(tool)) return null
  const local = inside(segments, where.root)
  if (local === null) {
    const open = [where.temp, `${where.claude}/projects`, `${where.claude}/plans`]
    return open.some((dir) => inside(segments, dir)) ? null : 'outside-write'
  }
  // A second copy of the project, in which an agent may work, has the same files.
  const file = local.replace(COPY, '')
  if (SETTINGS.includes(file) || file.startsWith('.git/')) return 'protected-file'
  if (HOOK_CONFIG.test(file.split('/').at(-1))) return 'hook-file'
  return file.startsWith('.github/') ? 'ci-file' : null
}

// A glob asks for a secret file when one of its parts starts with `.env` and is a wildcard or a secret name. White space
// separates two globs in Grep's field; in Glob's pattern it may also be part of a name, so both readings count there.
const globsSecret = (glob, cut) =>
  slashed(glob)
    .split(cut)
    .some((part) => /^\.env/i.test(part) && (/[*?[]/.test(part) || isSecretEnvName(part)))

function judgeSearch(tool, input, base) {
  if (typeof input.pattern !== 'string') return 'input'
  const id = typeof input.path === 'string' ? judgePath('Read', input.path, base) : null
  if (id) return id
  const glob = tool === 'Glob' ? input.pattern : input.glob
  if (typeof glob !== 'string') return null
  return globsSecret(glob, /[/{},\s]/) || (tool === 'Glob' && globsSecret(glob, /[/{},]/)) ? 'env-file' : null
}

// ---- the shell reader --------------------------------------------------------------------------
//
// One reader for Bash and PowerShell. It splits a command line into commands and words and knows quotes, the escape
// character, the separators, comments and a here-document; it knows no variable, function or alias. What it cannot
// read is a known gap, not a reason to teach it more shell.

const SEPARATORS = ';&|\n(){}'
// `cat` and its here-document mark, up to the end of that line: this is how Claude Code writes a commit message.
const CAT_HEREDOC =
  /[ \t]*cat\b(?:\$\{[^\n{}]*\}|[^\n;&|(){}`'"\\<]|<(?!<)|'[^'\n]*'|"[^"\n]*")*<<(-?)[ \t]*(?:'([^'\n]+)'|"([^"\n]+)"|\\([\w.-]+)|([\w.-]+))(?=[\s;&|)<>])[^\n]*\n/y

// Where the body of the here-document `cat` reads at `at` starts and ends; null when there is none, or when the shell
// would run commands inside it. `to` is -1 when its last line is missing.
function catBody(text, at) {
  CAT_HEREDOC.lastIndex = at
  const [header, dash, ...names] = CAT_HEREDOC.exec(text) ?? []
  if (header === undefined) return null
  const from = at + header.length
  const mark = names.find((name) => name !== undefined)
  for (let line = from; line < text.length; line = text.indexOf('\n', line) + 1 || text.length) {
    let start = line
    while (dash && text[start] === '\t') start += 1
    if (text.startsWith(mark, start) && [undefined, '\n', ')'].includes(text[start + mark.length])) {
      return names[3] !== undefined && /`|\$\(/.test(text.slice(from, line)) ? null : { from, to: line }
    }
  }
  return { from, to: -1 }
}

// The commands of `source`, each a list of words. A word keeps its `text` as the shell passes it on and `raw` with its
// backslashes; `head` is what stands before its first quote, when it has one; `op` marks a `<` or `>`. `live` holds, for
// each command the shell would run inside double quotes, its text up to where another starts. `shell` is one of bash,
// powershell and cmd.
function readCommands(source, shell) {
  const text = source.replaceAll('\r\n', '\n')
  const posix = shell === 'bash'
  const escape = posix ? '\\' : '`'
  const commands = [[]]
  let [word, quote] = [null, '']
  // -1 in `body.to` and in `hereString`: the end was looked for once and is missing, so no later one is looked for.
  let body = { from: -1, to: 0 }
  let hereString = 0
  const put = (value, raw = value) => {
    word ??= { text: '', raw: '' }
    word.text += value
    word.raw += raw
    if (word.live) word.live[word.live.length - 1] += raw
  }
  const close = () => {
    if (word) commands.at(-1).push(word)
    word = null
  }
  const findBody = (at) => {
    if (body.to !== -1) body = catBody(text, at) ?? body
  }
  for (let i = 0; i < text.length; i += 1) {
    if (i === body.from && body.to !== -1) i = body.to
    const char = text[i]
    const after = text[i + 1]
    if (!quote && !word && commands.at(-1).length === 0 && char === 'c') findBody(i)
    const opens = !posix && !quote && !word && text.startsWith("@'\n", i)
    if (hereString !== -1) hereString = opens ? text.indexOf("\n'@", i + 2) : 0
    if (quote === "'") {
      if (char === "'") quote = ''
      else put(char)
    } else if (char === escape && after !== undefined && (!posix || !quote || '$`"\\\n'.includes(after))) {
      i += 1
      if (after !== '\n') put(after, posix ? `\\${after}` : after)
      else if (!posix && !quote) close()
    } else if (quote) {
      if (char === '"') quote = ''
      else {
        put(char)
        if (char === '`' || (char === '$' && after === '(')) {
          word.live ??= []
          word.live.push('')
          findBody(i + (char === '`' ? 1 : 2))
        }
      }
    } else if (hereString > 0) {
      // A PowerShell single-quoted here-string: data, unless a shell is started on it.
      put(text.slice(i + 3, hereString))
      word.data = true
      i = hereString + 2
    } else if (char === "'" || char === '"') {
      put('')
      word.head ??= word.text
      quote = char
    } else if (char === '#' && !word && shell !== 'cmd') {
      const end = text.indexOf('\n', i)
      i = end === -1 ? text.length : end - 1
    } else if (' \t\r'.includes(char)) close()
    else if (SEPARATORS.includes(char) || char === '`') {
      close()
      commands.push([])
    } else if (char === '<' || char === '>') {
      // The number in `2>` is the redirect's, not a word.
      if (word && /^\d+$/.test(word.text)) word = null
      close()
      commands.at(-1).push({ text: char, raw: char, op: true })
      // The `&` in `2>&1` is the redirect's too, not the end of a command.
      if (after === '&') i += 1
    } else put(char)
  }
  close()
  return commands
}

// ---- the shell rules ---------------------------------------------------------------------------

const ENV_NAME = /(?<![a-z0-9.-])\.env[^\s/,:;=|&<>(){}'"]*/gi
const HOOK_CONFIG_NAMED = /(?<![\w.-])\.?lefthook(?:-local)?\.(?:ya?ml|jsonc?|toml)(?!\w)/
const HOOKS_OFF =
  /core\.hookspath|(?<!\w)lefthook\w*\s*=|(?<![\w-])lefthook(?:\.(?:exe|cmd))?(?: -\S+){0,9} uninstall(?![\w-])/i
// Words before the program: wrappers that run it, and the shell's own words around it.
const WRAPPERS = 'sudo command env time nohup exec builtin timeout nice corepack winpty xargs'.split(' ')
const KEYWORDS = ['if', 'then', 'else', 'elif', 'while', 'until', 'do', '!']
// Programs that read their words as a command line, by the shell it is written for; `eval` reads it as the shell around.
const POSIX_SHELLS = ['bash', 'sh', 'zsh', 'dash', 'ksh', 'wsl']
const WINDOWS_SHELLS = ['cmd', 'powershell', 'pwsh', 'iex', 'start-process']
const INNER = [...POSIX_SHELLS, ...WINDOWS_SHELLS, 'eval']
const GIT_VALUES = ['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--config-env']
const HOST_VALUES = ['-R', '--repo']
const PACKAGE_MANAGERS = ['pnpm', 'npm', 'yarn', 'npx', 'pnpx', 'bunx', 'bun']
const PACKAGE_VALUES = ['-C', '--dir', '-F', '--filter', '--prefix']
const PACKAGE_RUNNERS = ['run', 'run-script', 'exec', 'dlx', 'x']
const CMD_DELETERS = ['rmdir', 'rd', 'del', 'erase']
const DELETERS = ['rm', 'ri', 'remove-item', ...CMD_DELETERS]
const RENAMERS = ['ren', 'rename', 'rni', 'rename-item']
const MOVERS = ['mv', 'move', 'mi', 'move-item', ...RENAMERS]
// The programs judged here. `grep` and `rg` are among them so that in `xargs -0 grep <word>` the word is no program.
const JUDGED = ['git', 'gh', 'glab', 'release-it', 'grep', 'rg'].concat(INNER, PACKAGE_MANAGERS, DELETERS, MOVERS)
// The folders of the project's root that hold what only the owner changes.
const FOLDERS = new Map(['.claude', 'scripts'].map((name) => [name, 'protected-file']))
FOLDERS.set('.git', 'hook-bypass').set('.github', 'ci-file')
// The texts read in this call, each with its shell and depth. One that comes again is not read again: a refusal ended
// the call, and a question was already handed up.
const seen = new Set()

// The first id that blocks among those `judge` gives for the items of `list`, else the first that asks, else null.
function firstId(list, judge) {
  let asked = null
  for (const item of list) {
    const id = judge(item)
    if (id && !ASKS.has(id)) return id
    asked ??= id
  }
  return asked
}

const isOption = (word) => word.text.startsWith('-')

// The words of `args` that are neither an option nor the value of one in `values`.
const operands = (args, values, read = ({ text }) => text) =>
  args.filter((word, at) => !isOption(word) && !(at > 0 && values.includes(read(args[at - 1]))))

// The readings of a word as a path: its backslashes as separators, or taken out; each as it stands, and tidied.
const bare = (text) => text.replaceAll('\\', '')
const READINGS = [slashed, bare, (text) => tidied(slashed(text)), (text) => tidied(bare(text))]

// A guarded name anywhere in a word.
function holdsName(text) {
  for (const [name] of text.matchAll(ENV_NAME)) if (/[*?[]/.test(name) || isSecretEnvName(name)) return 'env-file'
  const lower = text.toLowerCase()
  if (SETTINGS.some((name) => lower.includes(name))) return 'protected-file'
  if (lower.includes('.git/hooks') || lower.includes('.git/config')) return 'hook-bypass'
  if (HOOK_CONFIG_NAMED.test(lower)) return 'hook-file'
  return lower.includes('.github/') ? 'ci-file' : null
}

// A quoted text with a space in it is prose, or one path: only where that path ends counts. A path under `.github/` may
// have its space on one side of that name; prose has one on both.
function endsInName(text) {
  const last = text.split('/').at(-1)
  if (isSecretEnvName(opened(last)) || (/^\.env\S*$/i.test(last) && /[*?[]/.test(last))) return 'env-file'
  const path = `/${text.toLowerCase()}`
  if (SETTINGS.some((name) => path.endsWith(`/${name}`))) return 'protected-file'
  if (/\/\.git\/(?:hooks(?:\/[^/]*)?|config)$/.test(path)) return 'hook-bypass'
  if (HOOK_CONFIG.test(last.toLowerCase())) return 'hook-file'
  const [from, to] = [path.indexOf('/.github/'), path.lastIndexOf('/.github/')]
  const inCi = from !== -1 && (!/\s/.test(path.slice(0, from)) || !/\s/.test(path.slice(to)))
  return inCi ? 'ci-file' : null
}

// The id of a guarded folder that a word, or a part of its comma list, names whole: `scripts`, `./Scripts./`.
const folderId = (word) =>
  firstId([slashed(word.raw), bare(word.raw)].join().split(','), (path) =>
    FOLDERS.get(tidied(tidied(path).split('/').map(opened).join('/')).toLowerCase()),
  )

function judgeGit(args) {
  let at = 0
  while (args[at] && isOption(args[at])) at += GIT_VALUES.includes(args[at].text) ? 2 : 1
  const sub = args[at]?.text.toLowerCase()
  const rest = args.slice(at + 1)
  if (sub === 'tag') return rest.length > 0 ? 'tag' : null
  const end = rest.findIndex((word) => word.text === '--')
  const before = end === -1 ? rest : rest.slice(0, end)
  // Of a quoted text with a space in it, only what stands before the quote can be an option: `-nm"fix: a"`.
  const options = before.filter(isOption).map((word) => (word.prose ? word.head : word.text))
  if (options.some((option) => option.startsWith('--no-veri'))) return 'hook-bypass'
  if (sub === 'push') return judgePush(rest)
  if (sub === 'update-ref') return rest.some(({ text }) => text.startsWith('refs/tags/')) ? 'tag' : null
  if (sub === 'mv') return judgeMove(rest, MOVE_TARGETS)
  // `n` in a run of short flags, before a flag that takes the rest of the run as its value.
  if (sub === 'commit' && options.some((option) => /^-[^-nmFCctuS]*n/.test(option))) return 'hook-bypass'
  const paths = [...before.filter((word) => !isOption(word)), ...rest.slice(before.length + 1)]
  if (sub === 'rm') return firstId(paths, folderId)
  const forced = (option) => /^-[a-z]*f/i.test(option) || (option.length > 2 && '--force'.startsWith(option))
  if (sub !== 'add' || !options.some(forced)) return null
  const wide = paths.some((word) => /(?:^|\/)\.{0,2}$|[*?[]/.test(slashed(word.raw)))
  const all = options.some((option) => option === '--all' || /^-[a-z]*A/.test(option))
  return paths.length === 0 || wide || all ? 'forced-add' : null
}

// A plain push asks. One that rewrites or removes what is on GitHub, or that takes tags along, blocks. `+main` forces and
// `:main` deletes. git takes a long option from its first letters on, as soon as no other one begins with them.
function judgePush(args) {
  const texts = args.map(({ text }) => text)
  if (texts.some((text) => /^--(?:tag|follow)/.test(text) || text.includes('refs/tags/'))) return 'tag'
  const forced = (text) =>
    /^--(?:force|mi|de|pru|all|bra)/.test(text) || /^-[a-z]*[fd]/.test(text) || /^[+:]./.test(text)
  return texts.some(forced) ? 'forced-push' : 'push'
}

// The first word behind a package manager's own names a script (`start` always) or a program the words after it go to.
function judgePackage(name, args, shell, depth) {
  const values = name === 'npm' || name === 'npx' ? [...PACKAGE_VALUES, '-w', '--workspace'] : PACKAGE_VALUES
  const words = operands(args, values)
  const untagged = args.some(({ text }) => /^--(?:no-git-tag-version|git-tag-version=false)$/.test(text))
  if (words[0]?.text === 'version' && words.length > 1 && !untagged) return 'tag'
  const first = words.find(({ text }) => !PACKAGE_RUNNERS.includes(text))
  if (first === undefined || first.text === 'start') return null
  if (/^(?:release|release-it|publish)(?:@.*)?$/.test(first.text)) return 'release'
  const opens = /\s/.test(first.text) || [...WRAPPERS, ...JUDGED].includes(programOf(first.text))
  if (depth === 3) return opens ? 'unreadable' : null
  if (/\s/.test(first.text)) return judgeShell(first.text, shell, depth + 1)
  return judgeCommand(args.slice(args.indexOf(first)), shell, depth + 1)
}

// A plain folder: a relative path that stays below the folder it starts from, spelt without anything the shell fills in.
function isPlainFolder(word) {
  const parts = slashed(word.raw).split(',').filter(Boolean)
  const plain = (part) => {
    const segments = part.split('/').map((segment) => segment.trim())
    if (/[$`%~*?[\]{}:]/.test(part) || part.startsWith('/') || segments.includes('..')) return false
    const first = segments.map(opened).find(Boolean)
    return first !== undefined && !['.git', '.claude'].includes(first.toLowerCase())
  }
  return parts.length > 0 && parts.every(plain)
}

// `option` and its short forms, down to `least` characters.
const forms = (option, least) => [...option].map((_, at) => option.slice(0, at + 1)).slice(least - 1)
const RECURSIVE = [...forms('--recursive', 3), ...forms('-recurse', 2)]

function judgeDelete(name, args) {
  const cmdOption = (word) => CMD_DELETERS.includes(name) && /^\/{1,2}[a-z]$/i.test(word.raw)
  const recursive = (word) => {
    const option = word.text.toLowerCase().split(':')[0]
    if (cmdOption(word)) return option.endsWith('s')
    return /^-[dfirv]+$/.test(option) ? option.includes('r') : RECURSIVE.includes(option)
  }
  const targets = args.filter((word) => !isOption(word) && !cmdOption(word))
  if (!args.some(recursive)) return null
  return targets.length > 0 && targets.every(isPlainFolder) ? firstId(targets, folderId) : 'recursive-delete'
}

const MOVE_TARGETS = ['-t', '--target-directory', ...forms('-destination', 4), ...forms('-newname', 3)]

// A move or a rename takes away every operand but its destination: what an option for it names, else the last one.
function judgeMove(args, targets) {
  const read = ({ text }) => (text.length > 2 ? text.toLowerCase() : text)
  const paths = operands(args, targets, read)
  const isNamed = args.some((word) => targets.includes(read(word).split(/[=:]/)[0]))
  return firstId(isNamed ? paths : paths.slice(0, -1), folderId)
}

const ENCODED = ['-ec', ...forms('-encodedcommand', 2)]

// `args` read again as a command line of the shell `name` starts. The fourth shell in a row is not read.
function judgeInner(name, args, shell, depth) {
  const encoded = ({ text }) => ENCODED.includes(text.toLowerCase().replace(/^\/{1,2}/, '-'))
  if ((name === 'powershell' || name === 'pwsh') && args.some(encoded)) return 'unreadable'
  if (depth === 3) return 'unreadable'
  const windows = WINDOWS_SHELLS.includes(name)
  const words = args.filter((word) => !isOption(word) && !(windows && /^\/{1,2}[a-z]\w*$/i.test(word.text)))
  const line = (list) => {
    const text = list.map((word) => word.text).join(' ')
    return name === 'start-process' ? text.replaceAll(',', ' ') : text
  }
  const tail = words.length > 0 ? args.slice(args.indexOf(words[0])) : []
  const lines = new Set([line(words), line(tail), ...args.map((word) => word.text).filter((text) => /\s/.test(text))])
  const inner = POSIX_SHELLS.includes(name) ? 'bash' : name === 'cmd' ? 'cmd' : windows ? 'powershell' : shell
  return firstId(lines, (text) => judgeShell(text, inner, depth + 1))
}

function programOf(text) {
  const base = text.toLowerCase().split(/[\\/]/).at(-1)
  const name = base.replace(/\.(?:exe|cmd|bat|ps1)$/, '').replace(/^invoke-expr.*/, 'iex')
  return name === 'start' ? 'start-process' : name
}

function judgeCommand(words, shell, depth) {
  // Without the redirects: they are no arguments.
  const list = words.filter((word, at) => !word.op && !words[at - 1]?.op)
  let [at, wrapped, name] = [0, false, '']
  for (; at < list.length; at += 1) {
    const { text, head } = list[at]
    name = programOf(head === undefined ? text.replace(/^\$[\w:]+=/, '') : text)
    // Behind a wrapper: a number, an option, and the value of one, which is a program only when it is one judged here.
    const isValue = at > 0 && /^-(?!-$)[^=]*$/.test(list[at - 1].text) && !JUDGED.includes(name)
    const skipped = wrapped && (isValue || isOption(list[at]) || /^\d+(?:\.\d+)?[smhd]?$/.test(text))
    if (WRAPPERS.includes(name)) wrapped = true
    else if (text.startsWith('$') && list[at + 1]?.text === '=') at += 1
    else if (!skipped && !KEYWORDS.includes(text) && !/^(?:\w+\+?=|\$[\w:]+=$)/.test(text)) break
  }
  if (at >= list.length) return null
  const args = list.slice(at + 1)
  if (INNER.includes(name)) return judgeInner(name, args, shell, depth)
  if (PACKAGE_MANAGERS.includes(name)) return judgePackage(name, args, shell, depth)
  if (name === 'git') return judgeGit(args)
  if (DELETERS.includes(name)) return judgeDelete(name, args)
  if (RENAMERS.includes(name)) return judgeMove(args, [...MOVE_TARGETS, '-n', '-N'])
  if (MOVERS.includes(name)) return judgeMove(args, MOVE_TARGETS)
  if (name === 'gh' || name === 'glab') return operands(args, HOST_VALUES)[0]?.text === 'release' ? 'release' : null
  return name === 'release-it' ? 'release' : null
}

function judgeShell(source, shell, depth = 0) {
  const known = seen.size
  if (seen.add(`${shell}${depth}${source}`).size === known) return null
  const commands = readCommands(source, shell)
  // Prose is a quoted text with a space in it, unless it is a command's first word or holds a command of its own.
  const isProse = (word, at) => at > 0 && word.head !== undefined && !word.live && /\s/.test(word.text)
  for (const list of commands) for (const [at, word] of list.entries()) word.prose = isProse(word, at)
  const words = commands.flat().filter((word) => !word.op && !word.data)
  const plain = words.filter((word) => !word.prose && !word.live)
  // Judged whole and piece by piece: a quote or a `#` before a live command must not hide it.
  const live = words.flatMap((word) => (word.live ? [word.raw, ...word.live] : []))
  // A variable set to a text with a space in it: `"LEFTHOOK_CONFIG=my hooks.yml"`.
  const firsts = words.filter((word) => !word.live).map(({ text, prose }) => (prose ? text.split(/\s/)[0] : text))
  const rules = [
    () => firstId(READINGS, (read) => holdsName(plain.map((word) => read(word.raw)).join(' '))),
    () => firstId(words, (word) => (word.prose ? firstId(READINGS, (read) => endsInName(read(word.raw))) : null)),
    () => firstId(live, (text) => judgeShell(text, shell, depth)),
    () => (HOOKS_OFF.test(firsts.join(' ')) ? 'hook-bypass' : null),
    () => firstId(commands, (list) => judgeCommand(list, shell, depth)),
  ]
  return firstId(rules, (rule) => rule())
}

const judgeCommandText = (command, shell) =>
  typeof command === 'string' && command.length <= COMMAND_LIMIT ? judgeShell(command, shell) : 'input'

/**
 * Judges one tool call, the hook's own JSON: null allows it, `{ id, reason, asks }` blocks it, or asks the owner when
 * `asks` is true. Reads no file and starts nothing. `where` names three folders: the project's `root`, the `temp`
 * folder and Claude Code's own (`claude`).
 * @public
 */
export function decide(call, where) {
  const { tool_name: tool, tool_input: input } = call ?? {}
  let id = null
  seen.clear()
  if (typeof tool !== 'string' || typeof input !== 'object' || input === null || Array.isArray(input)) id = 'input'
  else {
    const base = typeof call.cwd === 'string' && call.cwd !== '' ? call.cwd : where.root
    if (tool === 'Read' || WRITERS.includes(tool)) id = judgeFile(tool, input, base, where)
    else if (tool === 'Glob' || tool === 'Grep') id = judgeSearch(tool, input, base)
    // A Monitor call with a command runs it in Bash.
    else if (tool === 'Bash' || (tool === 'Monitor' && 'command' in input)) id = judgeCommandText(input.command, 'bash')
    else if (tool === 'PowerShell') id = judgeCommandText(input.command, 'powershell')
  }
  return id && { id, reason: REASONS[id], asks: ASKS.has(id) }
}

// ---- the owner's approval ----------------------------------------------------------------------

const hollow = (text) => text.replace(/[^\n]/g, ' ')
const unixed = (text) => text.replace(/\r\n?/g, '\n')
// Claude Code finds the old text of an edit also when only its quotes are the straight ones.
const straight = (text) => text.replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"')

// `text` with blanks in place of its fenced blocks and comments, each sign in its place. It reads as scripts/map.mjs
// does for the work check. This file imports no other script, so that a broken one does not stop every call.
function proseOf(text) {
  let fence = null
  const lines = text.split('\n').map((line) => {
    const [, mark, rest] = /^[\s>]*(?:[-*+]\s+|\d+[.)]\s+)?(`{3,}|~{3,})(.*)$/.exec(line) ?? []
    if (fence === null) {
      if (!mark || (mark.startsWith('`') && rest.includes('`'))) return line
      fence = mark
    } else if (mark?.startsWith(fence) && rest.trim() === '') fence = null
    return hollow(line)
  })
  const plain = lines.join('\n')
  // A comment does not begin inside a code span, and a span stays in its paragraph, list item or table row.
  const blocks = plain.split(/\n(?=[^\S\n]*(?:\n|$|[-*+>|#]|\d+[.)]))/)
  const spans = /(?<!`)(`+)(?!`)[^]*?(?<!`)\1(?!`)/g
  const masked = blocks.map((block) => block.replace(spans, (span) => span.replaceAll('<!', '..'))).join('\n')
  let [shown, done] = ['', 0]
  for (let from = masked.indexOf('<!--'); from >= 0; from = masked.indexOf('<!--', done)) {
    const end = masked.indexOf('-->', from) + 3
    if (end < 3) break
    shown += plain.slice(done, from) + hollow(plain.slice(from, end))
    done = end
  }
  return shown + plain.slice(done)
}

// What the one `Approved:` line of a plan says; '' when it is empty, when there is none and when there are two.
function approvalOf(text) {
  const said = proseOf(text)
    .split('\n')
    .filter((line) => line.startsWith('Approved:'))
  if (said.length !== 1) return ''
  const words = said[0].slice(9).trim()
  const left = words.replace(/<!--[^]*?-->/g, '')
  return left.replace(/^[ \t]*(?:[-*+][ \t]+)?\*(?![\s*])[^*]*\*[ \t]*$/gm, '').trim()
}

// What a plan may change in the checks: the text of its first section "Tests and settings that change", or ''.
function changesOf(text) {
  let start = -1
  for (const match of proseOf(text).matchAll(/^(#{1,2})[ \t]+(.*)$/gm)) {
    if (start >= 0) return text.slice(start, match.index)
    const name = match[2].replace(/[ \t]+#*[ \t]*$/, '').toLowerCase()
    if (match[1] === '##' && name === 'tests and settings that change') start = match.index + match[0].length
  }
  return start >= 0 ? text.slice(start) : ''
}

// The lines of that section that say what changes, read as `changedLines` of scripts/check-work.mjs reads them.
const KIND =
  /^[ \t]*(?:[-*+][ \t]+)?(?:\*\*|__)?(new|changed)(?:\*\*|__)?[ \t]*:(?:\*\*|__)?[ \t]*(?:(none|nothing)\b)?/i
function changedLines(text) {
  let open = false
  const lines = text.split('\n').filter((line) => {
    const kind = KIND.exec(line)
    if (kind) open = kind[1].toLowerCase() === 'changed' && !kind[2]
    return open
  })
  return lines.join('\n')
}

// `text` after the edits of one call, or null when the tool refuses one of them: it changes nothing then.
function edited(text, edits) {
  if (!Array.isArray(edits)) return null
  for (const edit of edits) {
    if (typeof edit?.old_string !== 'string' || typeof edit.new_string !== 'string') return null
    const from = unixed(edit.old_string)
    if (from === '' && text !== '') return null
    const [where, what] = text.includes(from) ? [text, from] : [straight(text), straight(from)]
    const between = what === '' ? ['', ''] : where.split(what)
    if (between.length === 1 || (between.length > 2 && edit.replace_all !== true)) return null
    let at = 0
    const kept = between.map(({ length }) => {
      const part = text.slice(at, at + length)
      at += length + what.length
      return part
    })
    text = kept.join(unixed(edit.new_string))
  }
  return text
}

// Where a path leads when each link on it is followed; what is not there yet keeps its name.
function followed(path) {
  try {
    return slashed(realpathSync.native(path))
  } catch {
    const cut = path.lastIndexOf('/')
    return /^(?:[a-z]:)?$/i.test(path.slice(0, Math.max(cut, 0)))
      ? path
      : followed(path.slice(0, cut)) + path.slice(cut)
  }
}

// The plan that this call writes: { plan, before, after }, its path from the project and its text; null for every other
// call. `after` is null when the tool refuses the call.
function planIn(call, root, read = (file) => readFileSync(file, 'utf8')) {
  const { tool_name: tool, tool_input: input } = call
  if (!['Edit', 'Write', 'MultiEdit'].includes(tool) || typeof input.file_path !== 'string') return null
  const base = typeof call.cwd === 'string' && call.cwd !== '' ? call.cwd : root
  const below = (segments, dir) => segments.slice(segmentsOf(dir, dir).length).join('/')
  const segments = segmentsOf(input.file_path, base)
  const start = /^[a-z]:$/i.test(segments[0]) ? '' : '/'
  const file =
    inside(segments, root) === null ? start + segments.join('/') : `${slashed(root)}/${below(segments, root)}`
  let plan = null
  // The path as it is written, or else where its links lead: git lists the plan under one of the two.
  const places = [
    [followed(file), followed(slashed(root))],
    [file, root],
  ]
  for (const [path, dir] of places) {
    const parts = segmentsOf(path, dir)
    if (/^work\/plans\/.+\.md$/.test((inside(parts, dir) ?? '').replace(COPY, ''))) plan = below(parts, dir)
  }
  if (plan === null) return null
  let before = ''
  try {
    before = unixed(read(file))
  } catch {
    // no such file yet
  }
  const after = tool === 'Write' ? input.content : edited(before, tool === 'Edit' ? [input] : input.edits)
  return { plan, before, after: typeof after === 'string' ? unixed(after) : null }
}

// The plan whose approval this call fills or changes, or null.
function approvalIn(call, root, read) {
  const { plan, before, after } = planIn(call, root, read) ?? {}
  const approval = after ? approvalOf(after) : ''
  return approval !== '' && approval !== approvalOf(before) ? plan : null
}

// The approved plan to which this call adds a test or a setting that it may change, or null: the owner said yes to it
// without that one. Asked after approvalIn, which has the plans whose approval is new.
function widenedIn(call, root, read) {
  const { plan, before, after } = planIn(call, root, read) ?? {}
  if (!after || approvalOf(after) === '') return null
  const adds = (part) => {
    const words = (text) => part(changesOf(text)).split(/[\s`,;()[\]"'*]+/)
    const known = new Set(words(before))
    return words(after).some((word) => word !== '' && !known.has(word))
  }
  return adds((text) => text) || adds(changedLines) ? plan : null
}

// The approved plan that this call gives to another branch, or to none; else null. An approval belongs to one branch. A
// line that is emptied can be filled with another name in a second edit, so the first of the two asks.
function movedIn(call, root, read) {
  const { plan, before, after } = planIn(call, root, read) ?? {}
  if (!after || approvalOf(after) === '') return null
  const branchOf = (text) => /^Branch:[ \t]*(.*)$/m.exec(proseOf(text))?.[1].trim() ?? ''
  const [from, to] = [branchOf(before), branchOf(after)]
  return from !== '' && from !== to ? plan : null
}

// ---- the start ---------------------------------------------------------------------------------

// True when Node started this file itself, false when another script or a line for `node -e` imports it. When that cannot
// be told, true: a guard that does nothing would let every call through. `import.meta` has a field for this only on a
// recent Node.
function started() {
  if (process.argv[1] === undefined) return false
  try {
    return realpathSync(process.argv[1]).toLowerCase() === realpathSync(FILE).toLowerCase()
  } catch {
    return true
  }
}

// The hook's JSON from stdin; undefined when it is longer than the limit or is no JSON.
async function readCall() {
  let text = ''
  process.stdin.setEncoding('utf8')
  for await (const chunk of process.stdin) {
    text += chunk
    if (process.stdin.bytesRead > INPUT_LIMIT || text.length > INPUT_LIMIT) return undefined
  }
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

// The exit waits for the line to be written: a reader that is gone still gets the exit code.
function block({ id, reason }) {
  process.stderr.write(`scripts/guard.mjs blocked this call [${id}]: ${reason}\n`, () => process.exit(2))
}

async function main() {
  // Until a call is judged, every way out of this process blocks it.
  process.exitCode = 2
  process.stderr.on('error', () => process.exit(2))
  // The timer bounds the wait for the call. The judgement runs in one go, so COMMAND_LIMIT is what bounds that.
  const limit = setTimeout(() => block({ id: 'timeout', reason: REASONS.timeout }), TIME_LIMIT)
  try {
    const call = await readCall()
    clearTimeout(limit)
    // The project is the folder this file's own folder is in; no variable is trusted for it.
    const root = slashed(FILE).split('/').slice(0, -2).join('/')
    const claude = process.env.CLAUDE_CONFIG_DIR || `${homedir()}/.claude`
    const verdict = decide(call, { root, temp: tmpdir(), claude })
    const plan = verdict ? null : approvalIn(call, root)
    const wider = verdict || plan ? null : widenedIn(call, root)
    const moved = verdict || plan || wider ? null : movedIn(call, root)
    if (verdict && !verdict.asks) block(verdict)
    else if (!verdict && !plan && !wider && !moved) process.exit(0)
    else {
      const reason = verdict
        ? verdict.reason
        : plan
          ? `This fills or changes the approval of ${plan}. Say yes only if you approve that plan.`
          : wider
            ? `This adds to the tests and settings that ${wider} may change. You approved that plan without it. Say yes only if these checks may change.`
            : `This takes your approval of ${moved} off its branch. Say yes only if the same plan goes on under another one.`
      const answer = { hookEventName: 'PreToolUse', permissionDecision: 'ask', permissionDecisionReason: reason }
      process.stdout.write(`${JSON.stringify({ hookSpecificOutput: answer })}\n`, () => process.exit(0))
    }
  } catch {
    block({ id: 'internal', reason: REASONS.internal })
  }
}

if (started()) main()
