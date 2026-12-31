// Brings a database up to date: our own tables with Prisma's tool, then those of the list of work with the tool of pg-boss
// (docs/adr/0035). `--db <address>` names the database. Without it, it is the one of `compose.yaml`. No variable is read, so
// both tools always get the same one. The address, with its password, stands in the words of this command and in those of
// Prisma's tool, where other programs of the machine can read it (docs/devops-ci-note.md, what step 7 must still prove).
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

const LOCAL = 'postgresql://ziwi:ziwi@127.0.0.1:5435/ziwi'
const { db } = parseArgs({ options: { db: { type: 'string', default: LOCAL } } }).values

const run = (tool, words, env = {}) => {
  const file = fileURLToPath(new URL(tool, import.meta.url))
  const { status } = spawnSync(process.execPath, [file, ...words], {
    env: { ...process.env, ...env },
    stdio: ['ignore', 'inherit', 'inherit'],
  })
  if (status !== 0) process.exit(status ?? 1)
}

run('prisma.mjs', ['db', 'migrate', '--db', db])
// This tool also takes it from a variable, so it does not stand there a third time.
run('../node_modules/pg-boss/dist/cli.js', ['migrate', '--schema', 'pgboss'], { PGBOSS_DATABASE_URL: db })
