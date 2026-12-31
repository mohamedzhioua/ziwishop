import { once } from 'node:events'
import { createServer, type AddressInfo, type Socket } from 'node:net'
import { createServer as createTlsServer } from 'node:tls'

/** An e-mail as it arrived: to whom the envelope says, and all that was sent. */
export interface Received {
  to: string[]
  raw: string
}

/** What the receiver answers to a command, where a test wants something else than yes. Null: it says nothing, ever. */
export type Answers = (command: string) => string | null | undefined

/**
 * A mail server for a test, on this machine only. It takes every e-mail, keeps it, and hands it on to nobody. No test uses another
 * one: no e-mail of a test leaves the computer. With a certificate it speaks TLS from the start.
 */
export async function mailReceiver(host = '127.0.0.1', port = 0, certificate?: { key: string; cert: string }) {
  const received: Received[] = []
  const commands: string[] = []
  const sockets = new Set<Socket>()
  const own: { answers: Answers; thinksFor: number } = {
    answers: () => undefined,
    /** So long it takes until it says that it has an e-mail, in milliseconds. */
    thinksFor: 0,
  }

  const talk = (socket: Socket) => {
    sockets.add(socket)
    socket.on('error', () => undefined).on('close', () => sockets.delete(socket))
    let to: string[] = []
    let rest = ''
    let isContent = false

    const say = (command: string, usual: string) => {
      const answer = own.answers(command)
      if (answer !== null) socket.write(`${answer ?? usual}\r\n`)
      return answer === undefined
    }
    /** Does one line, or the whole content. False: more has to come. */
    const readOne = (): boolean => {
      const ends = isContent ? '\r\n.\r\n' : '\r\n'
      const at = rest.indexOf(ends)
      if (at < 0) return false
      const read = rest.slice(0, at)
      rest = rest.slice(at + ends.length)
      if (isContent) {
        isContent = false
        const isFor = to
        const take = () => {
          // A line that begins with a dot was sent with two.
          if (say('CONTENT', '250 taken')) received.push({ to: isFor, raw: read.replaceAll('\r\n..', '\r\n.') })
        }
        if (own.thinksFor === 0) take()
        else setTimeout(take, own.thinksFor)
        return true
      }
      commands.push(read)
      if (/^EHLO/i.test(read)) say(read, '250-receiver\r\n250 8BITMIME')
      else if (/^DATA/i.test(read)) isContent = say(read, '354 go on')
      else if (/^RCPT TO:/i.test(read)) {
        if (say(read, '250 yes')) to.push(/<(.*)>/.exec(read)![1]!)
      } else {
        if (/^MAIL FROM:/i.test(read)) to = []
        say(read, '250 yes')
      }
      return true
    }
    socket.on('data', (bytes) => {
      rest += bytes.toString('utf8')
      while (readOne());
    })
    say('GREETING', '220 receiver')
  }
  const server = certificate ? createTlsServer(certificate, talk) : createServer(talk)

  const listen = async (at: number) => {
    server.listen(at, host)
    await once(server, 'listening')
    return (server.address() as AddressInfo).port
  }
  const known = await listen(port)
  const goAway = async () => {
    for (const socket of sockets) socket.destroy()
    if (server.listening) await new Promise((resolve) => server.close(resolve))
  }
  return Object.assign(own, {
    url: `${certificate ? 'smtps' : 'smtp'}://${host}:${known}`,
    received,
    /** Every line that is no content, such as `RCPT TO:<amal@example.com>`. */
    commands,
    /** Nobody answers at its address, until it comes back. */
    goAway,
    comeBack: () => listen(known),
    close: goAway,
  })
}
export type MailReceiver = Awaited<ReturnType<typeof mailReceiver>>

const bytesOf = (text: string, coding: string) => {
  if (/base64/i.test(coding)) return Buffer.from(text, 'base64')
  if (!/quoted-printable/i.test(coding)) return Buffer.from(text)
  const plain = text.replace(/=\r\n/g, '')
  return Buffer.from(
    plain.replace(/=([0-9A-F]{2})/g, (_, hex: string) => String.fromCharCode(parseInt(hex, 16))),
    'latin1',
  )
}

/** The headers of a part, each by its small name. A long one was sent on several lines. */
function partOf(raw: string) {
  const at = raw.indexOf('\r\n\r\n')
  const lines = raw
    .slice(0, at)
    .replace(/\r\n[ \t]+/g, ' ')
    .split('\r\n')
  const headers = lines.map((line): [string, string] => {
    const colon = line.indexOf(':')
    return [line.slice(0, colon).toLowerCase(), line.slice(colon + 1).trim()]
  })
  return { headers, body: raw.slice(at + 4) }
}

/** RFC 2047: a header that is not plain English is sent as `=?UTF-8?B?…?=`. */
const inWords = (header: string) =>
  header
    .replace(/\?=\s+=\?/g, '?==?')
    .replace(/=\?utf-8\?([bq])\?(.*?)\?=/gi, (_, kind: string, text: string) =>
      /b/i.test(kind)
        ? Buffer.from(text, 'base64').toString()
        : bytesOf(text.replaceAll('_', ' '), 'quoted-printable').toString(),
    )

/** An e-mail as a mail program shows it. */
export function opened({ raw }: Received) {
  const { headers, body } = partOf(raw)
  const header = (name: string) => headers.filter(([key]) => key === name).map(([, value]) => inWords(value))
  const boundary = /boundary="?([^";]+)"?/.exec(header('content-type')[0]!)![1]!
  const parts = body
    .split(`--${boundary}`)
    .slice(1, -1)
    .map((part) => partOf(part.slice(2)))
  const textOf = (type: string) => {
    const part = parts.find(({ headers }) =>
      headers.some(([key, value]) => key === 'content-type' && value.startsWith(type)),
    )!
    const coding = part.headers.find(([key]) => key === 'content-transfer-encoding')?.[1] ?? ''
    return bytesOf(part.body, coding).toString('utf8').replaceAll('\r\n', '\n').trim()
  }
  return { names: headers.map(([key]) => key), header, html: textOf('text/html'), text: textOf('text/plain') }
}
