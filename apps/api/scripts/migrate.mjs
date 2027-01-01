// Brings a database up to date, in five steps: the user of the API is made when it is missing, our own tables come with Prisma's
// tool, then those of the list of work with the tool of pg-boss (docs/adr/0035), that user gets its rights anew, and at the end
// PostgreSQL looks at what the tables hold.
//
// Two users, two addresses (docs/adr/0037). The owner of the tables: `--db`, else `MIGRATE_DATABASE_URL`, else the one of
// `compose.yaml`. The user of the API: `--app`, else `DATABASE_URL`, else the one that the API takes by itself; only its name and
// its password count here. No password stands in what this prints. The address of the owner stands in the words of this command and
// in those of Prisma's tool, where other programs of the machine can read it (docs/devops-ci-note.md, what step 7 must still prove).
import { spawnSync } from 'node:child_process'
import { createHash, createHmac, pbkdf2Sync, randomBytes } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { Client, escapeIdentifier, escapeLiteral } from 'pg'

const LOCAL_OWNER = 'postgresql://ziwi:ziwi@127.0.0.1:5435/ziwi'
/** The same stands in `src/config.ts`. Everybody can read this password, so it is good for this machine alone. */
const LOCAL_APP = 'postgresql://ziwi_app:ziwi_app@127.0.0.1:5435/ziwi'
const THIS_MACHINE = ['127.0.0.1', 'localhost', '[::1]']
/** What PostgreSQL says when another one made the same user a moment before. */
const WAS_MADE = ['42710', '23505']
/** Behind the `?` of an address these win over what stands before it, for `pg` or for other tools (`hostaddr`). */
const WIN = ['host', 'hostaddr', 'user', 'password', 'port']

const { MIGRATE_DATABASE_URL, DATABASE_URL } = process.env
const { db, app } = parseArgs({
  options: {
    db: { type: 'string', default: MIGRATE_DATABASE_URL || LOCAL_OWNER },
    app: { type: 'string', default: DATABASE_URL || LOCAL_APP },
  },
}).values
const owner = partsOf(db, 'the address of the owner (--db, MIGRATE_DATABASE_URL)')
const user = partsOf(app, 'the address of the API (--app, DATABASE_URL)')
if (user.name === '') stop('the address of the API (--app, DATABASE_URL) names no user')
if (user.name === owner.name) {
  stop(
    `the address of the API (--app, DATABASE_URL) names ${user.name}, the owner of the tables: the API needs another user`,
  )
}
if (!THIS_MACHINE.includes(owner.hostname) && user.password === partsOf(LOCAL_APP).password) {
  stop(`on another machine the user ${user.name} needs a password of its own: set DATABASE_URL, or give --app`)
}

await asOwner(makeUser)
run('prisma.mjs', ['db', 'migrate', '--db', db])
// This tool also takes it from a variable, so it does not stand there a third time.
run('../node_modules/pg-boss/dist/cli.js', ['migrate', '--schema', 'pgboss'], { PGBOSS_DATABASE_URL: db })
await asOwner(giveRights)
// A new column has no numbers yet, and without them PostgreSQL guesses how many rows a shop has. By itself it counts only once
// enough rows have changed. Each table is its own transaction here, so two of these do not stand in each other's way.
await asOwner((client) => client.query('ANALYZE'))

/** Ends with a reason that somebody can read. */
function stop(why) {
  console.error(`database:migrate: ${why}`)
  process.exit(1)
}

/** An error of `URL` repeats the whole address with its password, so none is ever thrown here. */
function partsOf(address, what) {
  if (!/^postgres(ql)?:\/\//.test(address) || !URL.canParse(address)) {
    stop(`${what} is not like postgresql://name:password@host:5432/database`)
  }
  const { hostname, username, password, searchParams } = new URL(address)
  const word = WIN.find((one) => searchParams.has(one))
  if (word)
    stop(
      `${what} has "${word}" behind its "?": write it before that, as in postgresql://name:password@host:5432/database`,
    )
  try {
    return { hostname, name: decodeURIComponent(username), password: decodeURIComponent(password) }
  } catch {
    return stop(`${what} has a % in its name or its password that stands for nothing: write it as %25`)
  }
}

function run(tool, words, env = {}) {
  const file = fileURLToPath(new URL(tool, import.meta.url))
  const { status } = spawnSync(process.execPath, [file, ...words], {
    env: { ...process.env, ...env },
    stdio: ['ignore', 'inherit', 'inherit'],
  })
  if (status !== 0) process.exit(status ?? 1)
}

async function asOwner(work) {
  const client = new Client({ connectionString: db, connectionTimeoutMillis: 10_000 })
  // When the server ends the connection, the question that fails says so.
  client.on('error', () => undefined)
  try {
    await client.connect()
    await work(client)
  } catch (error) {
    stop(error.message || error.code)
  } finally {
    await client.end().catch(() => undefined)
  }
}

/** A user belongs to the whole server. The tests of several databases run side by side, so two of these can meet. */
async function makeUser(client) {
  const { rowCount } = await client.query('SELECT 1 FROM pg_roles WHERE rolname = $1', [user.name])
  if (rowCount > 0) return
  if (user.password === '') stop(`the new user ${user.name} needs a password: write it into the address of the API`)
  const made = `CREATE ROLE ${escapeIdentifier(user.name)} LOGIN PASSWORD ${escapeLiteral(keptOf(user.password))}`
  try {
    await client.query(made)
    console.log(`database:migrate: made the user ${user.name} for the API`)
  } catch (error) {
    if (!WAS_MADE.includes(error.code)) throw error
  }
}

/** What PostgreSQL keeps of a password (RFC 5802). Sent in this form, the password itself stands in no log of the server. */
function keptOf(password) {
  const salt = randomBytes(16)
  const salted = pbkdf2Sync(password.normalize('NFKC'), salt, 4096, 32, 'sha256')
  const keyOf = (word) => createHmac('sha256', salted).update(word).digest()
  const stored = createHash('sha256').update(keyOf('Client Key')).digest('base64')
  return `SCRAM-SHA-256$4096:${salt.toString('base64')}$${stored}:${keyOf('Server Key').toString('base64')}`
}

/**
 * All that the API may do, and no more: every table of today is in it. It only reads the list of shops, and the signature with
 * which Prisma notices that the tables are those of another version.
 */
async function giveRights(client) {
  const name = escapeIdentifier(user.name)
  // One transaction: an API that runs meanwhile never stands without its rights. Two of these take turns.
  await client.query(`BEGIN;
    SELECT pg_advisory_xact_lock(hashtext('the rights of the API'));
    REVOKE ALL ON ALL TABLES IN SCHEMA public, pgboss, prisma FROM ${name};
    GRANT USAGE ON SCHEMA public, pgboss, prisma TO ${name};
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public, pgboss TO ${name};
    REVOKE INSERT, UPDATE, DELETE ON TABLE public.shop FROM ${name};
    GRANT SELECT ON TABLE prisma.signatures TO ${name};
    COMMIT`)
  console.log(`database:migrate: gave the user ${user.name} its rights`)
}
