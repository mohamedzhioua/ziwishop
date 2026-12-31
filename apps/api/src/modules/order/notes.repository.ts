import { Injectable } from '@nestjs/common'
import { Database, type Transaction } from '../../database/database.js'

/** An e-mail as staff looked at it. */
export interface WrittenEmail {
  subject: string
  html: string
  text: string
}

/** The only code that writes a note. The list of orders reads what was given up (`StaffOrdersRepository`). */
@Injectable()
export class NotesRepository {
  constructor(private readonly database: Database) {}

  /** The notes of an order, the newest first. Null: there is no such order. */
  async ofOrder(orderId: string) {
    const order = await this.database.client.orm.public.Order.where({ id: orderId })
      .select('id')
      .include('notes', (note) =>
        note
          .select('id', 'writtenAt', 'text')
          .include('email', (email) => email.select('sentAt', 'givenUpAt'))
          .orderBy((note) => note.id.desc()),
      )
      .first()
    return order?.notes ?? null
  }

  /** What the e-mail of a note needs of its order, and what may have changed since somebody looked. Null: no such order. */
  async orderFor(orderId: string, tx?: Transaction) {
    const { orm } = tx ?? this.database.client
    return await orm.public.Order.where({ id: orderId })
      .select('number', 'language', 'cancelledAt')
      .include('address', (address) => address.select('email'))
      .include('notes', (note) =>
        note
          .select('id')
          .where((note) => note.email.some())
          .orderBy((note) => note.id.desc())
          .limit(1),
      )
      .first()
  }

  /** The note that was written with this key, for whichever order. */
  async withKey(key: string, tx: Transaction) {
    return await tx.orm.public.OrderNote.where({ key })
      .select('id', 'orderId', 'writtenAt', 'text')
      .include('email', (email) => email.select('sentAt', 'givenUpAt'))
      .first()
  }

  /** Writes a note, and gives back its id. Without an e-mail it is for staff alone. */
  async add(
    note: { orderId: string; key: string; text: string; writtenAt: Date },
    email: WrittenEmail | null,
    tx: Transaction,
  ): Promise<string> {
    const { id } = await tx.orm.public.OrderNote.select('id').create(note)
    if (email) await tx.orm.public.OrderNoteEmail.createAll([{ noteId: id, ...email }])
    return id
  }

  /**
   * Hands over the e-mail of a note, and holds the address of its order until `work` is done, as
   * `OrderRepository.holdingAddress` does. `to` is null when the address is gone. Null: the note is for staff alone, or is
   * not there any more.
   */
  async holdingAddress(noteId: string, work: (email: EmailToSend | null) => Promise<void>): Promise<void> {
    await this.database.holding(async (tx) => {
      const note = await tx.orm.public.OrderNote.where({ id: noteId }).select('orderId', 'writtenAt').first()
      if (note === null) return null
      const { orderId, writtenAt } = note
      const address = await tx.orm.public.OrderAddress.where({ orderId }).select('email').forUpdate().first()
      const order = await tx.orm.public.Order.where({ id: orderId }).select('cancelledAt').first()
      // A statement of its own: it sees what whoever held the address before has written.
      const email = await tx.orm.public.OrderNoteEmail.where({ noteId })
        .select('subject', 'html', 'text', 'sentAt', 'givenUpAt')
        .first()
      return email && { ...email, to: address?.email ?? null, writtenAt, cancelledAt: order?.cancelledAt ?? null }
    }, work)
  }

  /** Writes what became of the e-mail of a note. */
  async became(noteId: string, what: 'sent' | 'given-up', moment: Date): Promise<void> {
    await this.database.save('', (tx) =>
      tx.orm.public.OrderNoteEmail.where({ noteId }).updateAndCount(
        what === 'sent' ? { sentAt: moment } : { givenUpAt: moment },
      ),
    )
  }
}

export interface EmailToSend extends WrittenEmail {
  to: string | null
  writtenAt: Date
  cancelledAt: Date | null
  sentAt: Date | null
  givenUpAt: Date | null
}
