// node .agents/skills/build-next/scripts/turn.mjs <command>: runs a heavy command while no other lane runs one.
// The lock is an open port. It is free again as soon as this program ends, in whatever way.
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { setTimeout as nap } from 'node:timers/promises'

const PORT = 47811
const isMine = () =>
  new Promise((done) => {
    const lock = createServer()
    lock.once('error', () => done(false))
    lock.listen(PORT, '127.0.0.1', () => done(true))
  })

const command = process.argv.slice(2).join(' ')
if (!command) {
  console.error('turn.mjs needs a command, such as: pnpm --filter @ziwishop/api run test')
  process.exit(2)
}
for (let said = false; !(await isMine()); said = true) {
  if (!said) console.error('another lane runs tests or a build: waiting for my turn')
  await nap(1000 + Math.random() * 1000)
}
spawn(command, { shell: true, stdio: 'inherit' }).on('close', (code) => process.exit(code ?? 1))
