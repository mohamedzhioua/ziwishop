import { setTimeout as pause } from 'node:timers/promises'
import { Inject, Injectable } from '@nestjs/common'
import { CONFIG, type Config } from '../../config.js'
import type { Country, WayToPay } from '../../countries.js'
import { shopHere } from '../../database/shop-pool.js'
import type { Language } from '../../languages.js'
import { Mailer, NotSent, type Email } from '../../mail/mailer.js'
import { orderEmail } from '../../mail/order-email.js'
import { NotesRepository } from './notes.repository.js'
import { OrderRepository, type OrderForEmail } from './order.repository.js'

/** So long it tries to write down what became of an e-mail, in milliseconds. */
const WRITES = 2 * 60_000
const WRITES_AGAIN = 1_000

/** What an e-mail became. */
type Became = 'sent' | 'given-up'
type WriteDown = (what: Became, moment: Date) => Promise<void>

/** Every e-mail that a buyer gets about an order. The list of work calls it: nobody waits for a mail server. */
@Injectable()
export class OrderEmailService {
  constructor(
    private readonly orders: OrderRepository,
    private readonly notes: NotesRepository,
    private readonly mailer: Mailer,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  /**
   * Sends it, unless that was done or given up before, and writes into the history what became of it. When it throws, it is to be
   * tried again. `payment` says how the order is paid. What can still go out twice stands in the README of `src/mail/`.
   */
  async send(orderId: string, way: WayToPay, isLastTry: boolean): Promise<void> {
    await this.orders.holdingAddress(orderId, async (order) => {
      if (order === null || order.history.some(({ event }) => event === 'mail-sent' || event === 'mail-given-up'))
        return
      const { address, cancelledAt } = order
      // To an order that staff have cancelled meanwhile, "we will call you" is wrong.
      const became = (what: Became, moment: Date) => this.orders.addEmailEvent(orderId, `mail-${what}`, moment)
      if (address === null || cancelledAt !== null) return await this.write('given-up', became)
      const { email: to, ...where } = address
      await this.deliver(
        { id: `order.${orderId}`, to, ...orderEmail(inEmail(order, where, way, this.config.SHOP_URL)) },
        isLastTry,
        became,
      )
    })
  }

  /**
   * The same for the e-mail of a note, exactly as staff looked at it. One that was written to a cancelled order goes out: it
   * may say why. One from before the cancelling does not: it may promise a parcel. The history says nothing of it, because
   * that one speaks of the e-mail of the purchase.
   */
  async sendNote(noteId: string, isLastTry: boolean): Promise<void> {
    await this.notes.holdingAddress(noteId, async (email) => {
      if (email === null || email.sentAt !== null || email.givenUpAt !== null) return
      const became = (what: Became, moment: Date) => this.notes.became(noteId, what, moment)
      const { to, subject, html, text, writtenAt, cancelledAt } = email
      const isOutdated = cancelledAt !== null && cancelledAt > writtenAt
      if (to === null || isOutdated) return await this.write('given-up', became)
      await this.deliver({ id: `note.${noteId}`, to, subject, html, text }, isLastTry, became)
    })
  }

  /** One try. `became` writes down how it ended, unless it is to be tried again. */
  private async deliver(email: Email, isLastTry: boolean, became: WriteDown): Promise<void> {
    if (!this.mailer.isOn) return await this.write('given-up', became)
    try {
      await this.mailer.send(email)
    } catch (error) {
      const isForGood = error instanceof NotSent && error.isForGood
      if (isForGood || isLastTry) await this.write('given-up', became)
      // So the list of work logs it. When it comes again, there is nothing left to do.
      throw error
    }
    await this.write('sent', became)
  }

  /** Without this line an e-mail that is out goes out again, so a database that is away for a moment is asked again. */
  private async write(what: Became, became: WriteDown): Promise<void> {
    const [moment, from] = [new Date(), performance.now()]
    for (;;) {
      try {
        return await became(what, moment)
      } catch (error) {
        if (performance.now() - from > WRITES) throw error
        await pause(WRITES_AGAIN)
      }
    }
  }
}

const inEmail = (
  order: OrderForEmail,
  address: Omit<NonNullable<OrderForEmail['address']>, 'email'>,
  way: WayToPay,
  shopUrl: string,
) => ({
  ...order,
  // As the shop front names it (`src/i18n/` there): in the shop of this job, in the country and the language of the purchase.
  page: `${shopUrl}/${shopHere().address}/${order.country}/${order.language}/order`,
  // Only a purchase writes these two, and it checks them.
  country: order.country as Country,
  language: order.language as Language,
  waitsForCall: order.needsCall && order.confirmedAt === null,
  address,
  way,
})
