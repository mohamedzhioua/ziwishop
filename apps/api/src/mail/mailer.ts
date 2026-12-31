import { createTransport } from 'nodemailer'
import type { Config } from '../config.js'

/** So long it waits for each step, in milliseconds. Nodemailer by itself waits for up to ten minutes. */
const PATIENCE = {
  dnsTimeout: 10_000,
  connectionTimeout: 10_000,
  greetingTimeout: 10_000,
  // Longer: a server that has taken an e-mail and is slow to say so would get it a second time.
  socketTimeout: 60_000,
}
/** And so long for all of it. A server can send one letter now and then for ever. The list of work waits longer than this. */
const LONGEST = 90_000

const THIS_MACHINE = ['127.0.0.1', '[::1]', 'localhost']

export interface Email {
  /** The same each time that the same e-mail is sent, so a program that gets it twice can show it once. */
  id: string
  to: string
  /** With whatever stands in a header, never something that a buyer typed. */
  subject: string
  html: string
  text: string
}

/**
 * No e-mail went out, as far as we know. It holds a code, such as `EENVELOPE_550`, and nothing else: what a mail server says can
 * repeat an address, and so can the error of Nodemailer.
 */
export class NotSent extends Error {
  constructor(
    readonly code: string,
    /** The server takes no e-mail for this address, today or tomorrow. */
    readonly isForGood: boolean,
  ) {
    super(code)
  }
}

/** Sends an e-mail over SMTP (docs/adr/0036). The only file that knows Nodemailer. */
export class Mailer {
  private readonly from: Config['MAIL_FROM']
  /** Null: no mail server is set, and nothing is ever sent. */
  private readonly transport: ReturnType<typeof createTransport> | null

  constructor({ MAIL_URL, MAIL_FROM }: Pick<Config, 'MAIL_URL' | 'MAIL_FROM'>) {
    this.from = MAIL_FROM
    this.transport = MAIL_URL === '' ? null : transportTo(MAIL_URL)
  }

  get isOn(): boolean {
    return this.transport !== null
  }

  /** Hands one e-mail over, to one address. It throws `NotSent`, and then nobody has it, or the answer got lost. */
  async send({ id, to, ...content }: Email): Promise<void> {
    if (this.transport === null || this.from === null) throw new NotSent('NO_MAIL_SERVER', false)
    const { address } = this.from
    try {
      await this.transport.sendMail({
        ...content,
        from: this.from,
        // Not as a text: Nodemailer would read `group:amal@example.com` as a list, and send it to somebody else.
        to: { name: '', address: to },
        messageId: `<${id}@${address.slice(address.lastIndexOf('@') + 1)}>`,
        // So that no answer of a machine, such as "I am on holiday", comes back.
        headers: { 'Auto-Submitted': 'auto-generated' },
        xMailer: false,
        signal: AbortSignal.timeout(LONGEST),
      })
    } catch (error) {
      throw notSent(error as Refused)
    }
  }
}

function transportTo(url: string) {
  const { hostname, username } = new URL(url)
  return createTransport({
    url,
    // Names, addresses and the password leave this machine only behind TLS.
    requireTLS: !THIS_MACHINE.includes(hostname),
    // By itself it sends without a sign-in when the server offers none, and says nothing.
    forceAuth: username !== '',
    ...PATIENCE,
  })
}

/** What we read of an error of Nodemailer. */
interface Refused {
  code?: string
  command?: string
  response?: string
  responseCode?: number
}

/** There is no such address, no such place, it is written wrongly, means several, has moved, or takes no e-mail at all. */
const WRONG_ADDRESS = /^5\d\d[ -]5\.1\.([12346]|10)\b/

/**
 * For good only when the server says that the address itself is wrong (RFC 3463, RFC 7505). At the same step it can refuse all that
 * we send, because of a setting, a limit or a rule of its own, with other codes or with none. Somebody can repair that.
 */
function notSent({ code = 'UNKNOWN', command, response = '', responseCode }: Refused): NotSent {
  const isForGood = command === 'RCPT TO' && WRONG_ADDRESS.test(response)
  return new NotSent([code, responseCode].filter(Boolean).join('_'), isForGood)
}
