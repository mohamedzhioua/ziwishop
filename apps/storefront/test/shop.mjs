// Starts the built shop front on a free port, for the tests in this folder.
import { execFileSync, spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { createServer } from 'node:net'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'

const app = path.resolve(import.meta.dirname, '..')
// Only this machine reaches it. Not 127.0.0.1: started with that one, Next.js takes its own pages for those of another
// server (docs/architecture/storefront-design.md, part 3).
const HOST = 'localhost'

function freePort() {
  return new Promise((resolve, reject) => {
    const probe = createServer()
    probe.once('error', reject)
    probe.listen(0, HOST, () => {
      const { port } = probe.address()
      probe.close(() => resolve(port))
    })
  })
}

function stop(server) {
  if (server.exitCode !== null || server.signalCode !== null) return
  if (process.platform === 'win32') {
    execFileSync('taskkill', ['/pid', String(server.pid), '/T', '/F'], { stdio: 'ignore' })
  } else {
    // The server leads its own process group, so this reaches its children too.
    process.kill(-server.pid, 'SIGKILL')
  }
}

/** The address of the running shop front, and the function that stops it. `settings` are added to its environment. */
export async function startShop(settings = {}) {
  if (!existsSync(path.join(app, '.next', 'BUILD_ID'))) {
    throw new Error('No build found. Run this first: pnpm --filter @ziwishop/storefront run build')
  }
  const port = await freePort()
  const origin = `http://${HOST}:${port}`
  const next = createRequire(import.meta.url).resolve('next/dist/bin/next')
  const server = spawn(process.execPath, [next, 'start', '--port', String(port), '--hostname', HOST], {
    cwd: app,
    env: { ...process.env, SHOP_URL: origin, ...settings },
    detached: process.platform !== 'win32',
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let output = ''
  server.stdout.on('data', (chunk) => (output += chunk))
  server.stderr.on('data', (chunk) => (output += chunk))

  const deadline = Date.now() + 90_000 // a busy laptop needs half a minute only to read the files
  while (Date.now() < deadline && server.exitCode === null) {
    try {
      await fetch(origin, { signal: AbortSignal.timeout(5_000) })
      return { origin, stop: () => stop(server) }
    } catch {
      await sleep(200)
    }
  }
  stop(server)
  throw new Error(`The shop front did not start.\n${output}`)
}
