// Starts Prisma's command-line tool, always the same way: `node scripts/prisma.mjs <its words>`.
// The tool sends a usage report on each run unless it is told not to. With `CI` it never asks a question, and it writes
// no note about the database of this laptop into `migrations/`.
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const tool = spawn(
  process.execPath,
  [fileURLToPath(new URL('../node_modules/prisma/dist/prisma.js', import.meta.url)), ...process.argv.slice(2)],
  {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    env: { ...process.env, CI: '1', PRISMA_DISABLE_TELEMETRY: '1' },
    stdio: ['ignore', 'inherit', 'inherit'],
  },
)
tool.on('error', (error) => {
  console.error(`prisma: ${error.message}`)
  process.exitCode = 1
})
tool.on('close', (code) => {
  process.exitCode = code ?? 1
})
