import { createHash } from 'node:crypto'
import { Injectable, NotFoundException } from '@nestjs/common'
import { Database, type Transaction } from '../../database/database.js'
import type { Language } from '../../languages.js'
import { noteEmail } from '../../mail/note-email.js'
import { NoAddress, Refusal } from '../../problem-details.js'
import { WorkList } from '../../work-list.js'
import type { NoteLook, OrderNote, OrderNotes } from './note-answers.js'
import { NotesRepository, type WrittenEmail } from './notes.repository.js'
import { StaffOrdersRepository } from './staff-orders.repository.js'

interface NewNote {
  /** The page makes one for each note that somebody begins. */
  key: string
  text: string
}

/** What staff write about an order: for themselves, or for the customer. */
@Injectable()
export class NotesService {
  constructor(
    private readonly database: Database,
    private readonly notes: NotesRepository,
    private readonly orders: StaffOrdersRepository,
    private readonly work: WorkList,
  ) {}

  async ofOrder(orderId: string): Promise<OrderNotes> {
    const notes = await this.notes.ofOrder(orderId)
    if (notes === null) throw noOrder()
    return { notes: notes.map(inAnswer) }
  }

  /** Keeps a note for staff alone. No e-mail is made for it, now or later. */
  async write(orderId: string, note: NewNote, moment: Date): Promise<OrderNote> {
    return await this.keep(orderId, note, null, moment)
  }

  /**
   * Keeps a note for the customer, and puts its e-mail on the list of work: exactly the one that was looked at. When
   * something has changed since then, such as a cancelled order or a note of somebody else, staff look again.
   */
  async send(orderId: string, { seen, ...note }: NewNote & { seen: string }, moment: Date): Promise<OrderNote> {
    return await this.keep(orderId, note, seen, moment)
  }

  /**
   * Two presses, and two people, stand in line at the order. The same key a second time gets the note of the first. `seen`
   * is null for a note for staff alone.
   */
  private async keep(
    orderId: string,
    { key, text }: NewNote,
    seen: string | null,
    writtenAt: Date,
  ): Promise<OrderNote> {
    return await this.database.save('/key', async (tx) => {
      if ((await this.orders.take(orderId, tx)) === null) throw noOrder()
      const before = await this.notes.withKey(key, tx)
      if (before !== null) {
        const isSame = before.orderId === orderId && before.text === text && (before.email === null) === (seen === null)
        if (!isSame) throw new Refusal([{ field: '/key', code: 'taken' }])
        return inAnswer(before)
      }
      const email = seen === null ? null : await this.emailSeen(orderId, text, seen, tx)
      const id = await this.notes.add({ orderId, key, text, writtenAt }, email, tx)
      if (email) await this.work.add('send-note-email', { noteId: id }, tx)
      return inAnswer({ id, writtenAt, text, email: email && { sentAt: null, givenUpAt: null } })
    })
  }

  /** The e-mail that somebody looked at. Refused when it would be another one now. */
  private async emailSeen(orderId: string, words: string, seen: string, tx: Transaction): Promise<WrittenEmail> {
    const { subject, html, text, ...now } = await this.look(orderId, words, tx)
    if (now.seen !== seen) throw new Refusal([{ field: '/seen', code: 'changed' }])
    return { subject, html, text }
  }

  /** The e-mail of a note as it would go out now. Nothing is written. */
  async look(orderId: string, words: string, tx?: Transaction): Promise<NoteLook> {
    const order = await this.notes.orderFor(orderId, tx)
    if (order === null) throw noOrder()
    if (order.address === null) throw new NoAddress()
    const to = order.address.email
    // Only a purchase writes it, and it checks the language.
    const language = order.language as Language
    const email = noteEmail({ number: order.number, language, words })
    const facts = [to, email.subject, email.html, email.text, order.cancelledAt !== null, order.notes[0]?.id ?? null]
    const seen = createHash('sha256').update(JSON.stringify(facts)).digest('hex')
    return { to, language, ...email, seen }
  }
}

const noOrder = () => new NotFoundException('No order has this id.')

type Row = NonNullable<Awaited<ReturnType<NotesRepository['ofOrder']>>>[number]

function inAnswer({ id, writtenAt, text, email }: Row): OrderNote {
  if (email === null) return { id, writtenAt, text, email }
  const { sentAt, givenUpAt } = email
  const state = sentAt !== null ? 'sent' : givenUpAt !== null ? 'given-up' : 'waiting'
  return { id, writtenAt, text, email: { state, moment: sentAt ?? givenUpAt } }
}
