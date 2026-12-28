// node .agents/skills/build-next/scripts/turn.mjs <command>: runs tests or a build while no other lane runs one.
// The lock is an open port. It is free again as soon as this program ends, in whatever way.
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { setTimeout as nap } from 'node:timers/promises'

const PORT = 47811
const isMine = () =>
  new Promise((done, fail) => {
    const lock = createServer()
    lock.once('error', (error) => (error.code === 'EADDRINUSE' ? done(false) : fail(error)))
    lock.listen(PORT, '127.0.0.1', () => done(true))
  })

const command = process.argv.slice(2).join(' ')
// Nothing else: the guard judges a command by its first words, and would not see a push behind this program.
if (!/^pnpm (?:verify|(?:--filter [\w@/-]+ )?run (?:test|build))$/.test(command)) {
  console.error('turn.mjs runs only: pnpm verify, or pnpm [--filter APP] run test|build')
  process.exit(2)
}
for (let said = false; !(await isMine()); said = true) {
  if (!said) console.error(`port ${PORT} is taken, most likely by another lane: waiting for my turn`)
  await nap(1000 + Math.random() * 1000)
}
spawn(command, { shell: true, stdio: 'inherit' }).on('close', (code) => process.exit(code ?? 1))
