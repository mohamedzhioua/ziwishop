export interface TakenEmail {
  /** To whom the envelope says. */
  to: string[]
  raw: string
}

/** A mail server on this machine that takes every e-mail and hands it on to nobody. Its `url` is a `MAIL_URL` for `startApi`. */
export function mailReceiver(): Promise<{ url: string; received: TakenEmail[]; close(): Promise<void> }>

/** An e-mail as a mail program shows it. */
export function opened(email: TakenEmail): { header(name: string): string[]; html: string; text: string }
