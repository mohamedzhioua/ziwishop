// The types and what each function is for: running-api.d.mts.
import { execFile, spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import { createServer } from 'node:net'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { promisify } from 'node:util'
import { copyBuiltDatabase } from './kept-database.mjs'
import { newPicturesFolder } from './pictures-folder.ts'
import { plainPicture } from './plain-picture.ts'
import { appAddressOf, onServer, SERVER } from './server.ts'

const app = path.resolve(import.meta.dirname, '../..')

export function freePort() {
  return new Promise((resolve, reject) => {
    const probe = createServer()
    probe.once('error', reject)
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address()
      probe.close(() => resolve(port))
    })
  })
}

export async function startApi(settings = {}) {
  if (!existsSync(path.join(app, 'dist', 'main.js'))) {
    throw new Error('No build found. Run this first: pnpm --filter @ziwishop/api run build')
  }
  try {
    await onServer('SELECT 1')
  } catch (cause) {
    if (process.env.CI) throw new Error(`no PostgreSQL answers at ${SERVER}`, { cause })
    // Not `console.log`: Vitest keeps that to itself when it skips the whole file.
    process.stderr.write(`database tests: NOT RUN. Nothing answers at ${SERVER}: docker compose up --detach --wait\n`)
    return null
  }

  const name = `ziwi_test_${randomBytes(6).toString('hex')}`
  const PICTURES_DIR = newPicturesFolder()
  // Also on a computer whose own environment names a mail server, a test sends nothing there.
  const own = { DATABASE_URL: appAddressOf(name), HOST: '127.0.0.1', PICTURES_DIR }
  const env = { ...process.env, MAIL_URL: '', ...settings, ...own }
  let origin
  let running = null
  let output = ''

  async function start() {
    output = ''
    const server = spawn(process.execPath, ['dist/main.js'], { cwd: app, env, stdio: ['ignore', 'pipe', 'pipe'] })
    server.stdout.on('data', (chunk) => (output += chunk))
    server.stderr.on('data', (chunk) => (output += chunk))
    running = server
    const deadline = Date.now() + 90_000 // a busy laptop needs half a minute only to read the files
    while (Date.now() < deadline && server.exitCode === null) {
      const ready = await fetch(`${origin}/api/health/ready`, { signal: AbortSignal.timeout(6_000) }).catch(() => null)
      if (ready?.ok) return
      await sleep(200)
    }
    await stop()
    throw new Error(`The API did not start.\n${output}`)
  }

  async function stop() {
    const server = running
    running = null
    if (!server || server.exitCode !== null || server.signalCode !== null) return
    const gone = new Promise((resolve) => server.once('exit', resolve))
    server.kill('SIGKILL')
    await gone
  }

  async function close() {
    await stop()
    await onServer(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`)
    await rm(PICTURES_DIR, { recursive: true, force: true })
  }

  await copyBuiltDatabase(name)
  try {
    // Last, so that no other program takes the port meanwhile.
    env.PORT = String(await freePort())
    origin = `http://${env.HOST}:${env.PORT}`
    await start()
  } catch (error) {
    await close()
    throw error
  }
  const run = (statement) => onServer(statement, name)
  const fill = async (product, word, shop = 'ziwi') => {
    await promisify(execFile)(process.execPath, ['dist/fill.js', shop, product, word], { cwd: app, env })
  }
  const addPicture = async (colourId, width, height) => {
    const response = await fetch(`${origin}/api/admin/ziwi/colours/${colourId}/pictures`, {
      method: 'POST',
      headers: { 'content-type': 'image/png' },
      body: await plainPicture(width, height),
    })
    if (response.status !== 201) throw new Error(`no picture was added: ${await response.text()}`)
    return (await response.json()).id
  }
  return { origin, fill, addPicture, run, said: () => output, stop, start, close }
}
