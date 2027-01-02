import { once } from 'node:events'
import { connect, createServer, type AddressInfo, type Socket } from 'node:net'

/** Stands between a program and PostgreSQL. `hang()`: it still takes connections and all that comes, and nothing comes back. */
export async function standIn() {
  let isHanging = false
  const sockets = new Set<Socket>()
  const server = createServer((from) => {
    const to = connect(5435, '127.0.0.1')
    const pass = (one: Socket, other: Socket) => {
      sockets.add(one)
      one.on('data', (part) => isHanging || other.write(part))
      one.on('error', () => other.destroy())
      one.on('close', () => other.destroy())
    }
    pass(from, to)
    pass(to, from)
  })
  await once(server.listen(0, '127.0.0.1'), 'listening')
  return {
    port: (server.address() as AddressInfo).port,
    hang: () => (isHanging = true),
    goOn: () => (isHanging = false),
    close: () => {
      for (const socket of sockets) socket.destroy()
      server.close()
    },
  }
}
