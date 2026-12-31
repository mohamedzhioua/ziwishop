import type { WayToPay } from '../countries.js'
import type { Language } from '../languages.js'
import { ar } from './ar.js'
import { en } from './en.js'
import { fr } from './fr.js'

/**
 * All that an e-mail says, once for each language. What stands inside a sentence comes in ready to be shown. No sentence takes the
 * name of a buyer: anybody can type a name, and the address of a stranger beside it.
 */
export interface Words {
  subject: (number: string) => string
  thanks: string
  /** Of the e-mail with a note of staff, which says nothing else of its own. */
  aboutSubject: (number: string) => string
  about: string
  order: (number: string) => string
  received: string
  /** For an order that somebody still has to confirm by phone. */
  weCall: string
  /** The way to the page of the order. */
  follow: string
  /** What the reader types there: the link holds neither. */
  followWith: string
  items: string
  kind: (colour: string, size: string) => string
  pieces: string
  delivery: string
  free: string
  total: string
  /** How it is paid, for each way that a country can have. */
  pay: Record<WayToPay, (total: string) => string>
  address: string
  returnDays: (days: number) => string
  returnFree: string
  returnCosts: (fee: string) => string
  /** What something is, on one line: `Total: £59.90`. */
  is: (what: string, value: string) => string
  /** In front of a fact of the business. */
  registration: string
  vatNumber: string
  email: string
  phone: string
}

export const WORDS: Record<Language, Words> = { ar, fr, en }
