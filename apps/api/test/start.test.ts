import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import path from 'node:path'
import { Client, Pool } from 'pg'
import { afterAll, afterEach, describe, expect, inject, it, vi } from 'vitest'
import { Database } from '../src/database/database.js'
import { useDatabase } from './support/database.js'
import { freePort } from './support/running-api.mjs'
import { addressOf, appAddressOf, onServer } from './support/server.js'

/** On a busy computer. */
const SOON = { timeout: 60_000, interval: 200 }

/** Runs the program that was built, as the server does. It ends with its test. */
const running: { end: () => void }[] = []
async function start(DATABASE_URL: string) {
  const PORT = String(await freePort())
  const program = spawn(process.execPath, ['dist/main.js'], {
    cwd: path.resolve(import.meta.dirname, '..'),
    env: { ...process.env, MAIL_URL: '', HOST: '127.0.0.1', PORT, DATABASE_URL },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let said = ''
  for (const stream of [program.stdout, program.stderr]) stream.on('data', (part: Buffer) => (said += part.toString()))
  running.push({ end: () => program.kill('SIGKILL') })
  return { said: () => said, ended: () => program.exitCode }
}
afterEach(() => running.splice(0).forEach(({ end }) => end()))

/** A user for `work` alone: it is gone afterwards. `rights` are words of `CREATE ROLE`. */
async function withUser(url: string, rights: string, work: (name: string, address: string) => Promise<void>) {
  const name = `ziwi_test_${randomBytes(6).toString('hex')}`
  await onServer(`CREATE ROLE ${name} LOGIN PASSWORD 'only-here' ${rights}`)
  try {
    await work(name, Object.assign(new URL(url), { username: name, password: 'only-here' }).href)
  } finally {
    await onServer(`DROP ROLE ${name}`)
  }
}

const REFUSED = (why: string) => `The API does not work with this database, because ${why}.`
const PASSES = (user = 'ziwi') =>
  REFUSED(
    `its user ${user} may pass over the rule that keeps the shops apart: DATABASE_URL has to name another one, such as ziwi_app`,
  )

describe('the start of the API', { tags: ['database'] }, () => {
  const { url, ownUrl, pool } = useDatabase({ isInShop: false })
  const databases: Database[] = []
  const connect = (address: string) => {
    const database = new Database(address)
    databases.push(database)
    return database
  }
  afterEach(() => Promise.all(databases.splice(0).map((database) => database.onApplicationShutdown())))

  it(
    'ends with a sentence when its user may pass over the rule, and says no password',
    { timeout: 90_000 },
    async () => {
      const api = await start(ownUrl)
      await expect.poll(api.ended, SOON).toBe(1)
      expect(api.said()).toContain(PASSES())
      expect(api.said()).not.toContain('ziwi:ziwi')
      expect(api.said()).not.toContain('successfully started')
    },
  )

  it('is refused by a user that owns a table, and by a table without its rule, which it names', async () => {
    await expect(connect(url).ping()).resolves.toBeUndefined()

    await pool.query('ALTER TABLE bag DISABLE ROW LEVEL SECURITY')
    const open = REFUSED('no rule keeps the shops apart in bag: run database:migrate')
    await expect(connect(url).ping()).rejects.toThrow(open)
    await pool.query('ALTER TABLE bag ENABLE ROW LEVEL SECURITY')

    await withUser(url, '', async (owner, address) => {
      try {
        await pool.query(`CREATE TABLE theirs (id int); ALTER TABLE theirs OWNER TO ${owner}`)
        const why = `its user ${owner} owns tables and could take their rule away: DATABASE_URL has to name another one, such as ziwi_app`
        await expect(connect(address).ping()).rejects.toThrow(REFUSED(why))
      } finally {
        await pool.query('DROP TABLE IF EXISTS theirs')
      }
    })
  })

  // No superuser, and nothing is theirs. The second has no right of its own either, but may become `ziwi` at any moment.
  it.each([
    ['with the right to pass over every rule', 'BYPASSRLS'],
    ['who is a member of the owner', 'NOINHERIT IN ROLE ziwi'],
  ])('is refused by a user %s', async (_, rights) => {
    await withUser(url, rights, async (user, address) => {
      await expect(connect(address).ping()).rejects.toThrow(PASSES(user))
    })
  })

  it('asks who it is before every other question, and with a wrong user it asks nothing else', async () => {
    const asked = vi.spyOn(Client.prototype, 'query')
    const questions = () => asked.mock.calls.map(([question]) => JSON.stringify(question))
    try {
      const many = (database: Database) => Array.from({ length: 5 }, () => database.client.orm.public.Variant.all())
      await Promise.all(many(connect(url)))
      expect(questions()[0]).toContain('rolbypassrls')
      expect(questions().filter((question) => question.includes('rolbypassrls'))).toHaveLength(1)

      asked.mockClear()
      const wrong = connect(ownUrl)
      const answers = await Promise.allSettled([...many(wrong), wrong.save('', () => Promise.resolve())])
      expect(answers.map(({ status }) => status)).toEqual(answers.map(() => 'rejected'))
      expect(questions().length).toBeGreaterThan(0)
      expect(questions().filter((question) => !question.includes('rolbypassrls'))).toEqual([])
    } finally {
      asked.mockRestore()
    }
  })
})

describe('the start of the API without a database', { tags: ['database'] }, () => {
  const name = `ziwi_test_${randomBytes(6).toString('hex')}`
  const make = () => onServer(`CREATE DATABASE ${name} TEMPLATE ${inject('builtDatabase')}`)
  const drop = () => onServer(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`)
  afterAll(drop, 60_000)

  it('works once there is one. When its user is the wrong one, it ends then', { timeout: 180_000 }, async () => {
    const [right, wrong] = [await start(appAddressOf(name)), await start(addressOf(name))]
    for (const api of [right, wrong])
      await expect.poll(api.said, SOON).toContain('Nest application successfully started')
    expect([right.ended(), wrong.ended()]).toEqual([null, null])

    await make()
    await expect.poll(wrong.ended, SOON).toBe(1)
    expect(wrong.said()).toContain(PASSES())

    // The list of work of the right one has begun: it writes its name into the database.
    const pool = new Pool({ connectionString: addressOf(name) })
    pool.on('error', () => undefined)
    try {
      const lists = async () => (await pool.query('SELECT FROM pgboss.instance')).rowCount
      await expect.poll(lists, SOON).toBe(1)
      expect(right.ended()).toBeNull()
    } finally {
      await pool.end()
    }
  })
})
