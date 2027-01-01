// The database that the tests of the two fronts copy. The migrations build it, and nothing else. Those tests start in
// several processes at once, so none of them can build it for all the others before the first test, as `built-database.ts`
// does for the tests of the API. It is built when it is needed and stays on the server for the next run.
import { createHash, randomBytes } from 'node:crypto'
import { globSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { Client } from 'pg'
import { migrate } from './migrate.ts'
import { addressOf, ownerWorksForZiwi } from './server.ts'

const app = path.resolve(import.meta.dirname, '../..')
const KEPT = 'ziwi_test_built_'

/** The name of the built database. It changes with all that decides what `database:migrate` builds. */
function nameToday() {
  const migrations = globSync('migrations/**/*.*', { cwd: app }).sort()
  const hash = createHash('sha256')
  // The contract says how far the migrations go, and `package.json` names the versions of Prisma and of pg-boss.
  for (const file of [
    ...migrations,
    'src/database/contract.json',
    'prisma.config.ts',
    'scripts/migrate.mjs',
    'package.json',
  ]) {
    hash.update(file).update(readFileSync(path.join(app, file)))
  }
  return KEPT + hash.digest('hex').slice(0, 12)
}

/** Makes the database `name`, a copy of the built one. */
export async function copyBuiltDatabase(name) {
  const built = nameToday()
  const server = new Client({ connectionString: addressOf('postgres'), connectionTimeoutMillis: 5_000 })
  await server.connect()
  try {
    // One process at a time: the others wait here. PostgreSQL takes the lock back when this connection ends, so also from a
    // process that was stopped in the middle.
    await server.query(`SELECT pg_advisory_lock(hashtext('${KEPT}'))`)
    const { rows } = await server.query('SELECT datname FROM pg_database WHERE starts_with(datname, $1)', [KEPT])
    if (!rows.some(({ datname }) => datname === built)) {
      // From migrations of another day, or left by a build that failed or was stopped.
      for (const { datname } of rows) await server.query(`DROP DATABASE ${datname} WITH (FORCE)`)
      await build(server, built)
    }
    await server.query(`CREATE DATABASE ${name} TEMPLATE ${built}`)
    await ownerWorksForZiwi(name)
  } finally {
    await server.end()
  }
}

/** The name comes last, so what has it is whole. It is closed before that, so nobody can change it. */
async function build(server, name) {
  const unfinished = `${KEPT}unfinished_${randomBytes(6).toString('hex')}`
  await server.query(`CREATE DATABASE ${unfinished}`)
  await migrate(addressOf(unfinished))
  await server.query(`ALTER DATABASE ${unfinished} ALLOW_CONNECTIONS false`)
  await server.query(`ALTER DATABASE ${unfinished} RENAME TO ${name}`)
}
