import { Injectable } from '@nestjs/common'
import { fingerprintOf } from '../../bag-cookie.js'
import { shopHere } from '../../database/shop-pool.js'

/** So many wrong tries each number has, */
const MOST = 5
/** in so many milliseconds. */
const WHILE = 15 * 60_000
/** Of so many numbers the tries are kept in each shop, the newest. */
const NUMBERS = 10_000

/**
 * The wrong tries to follow an order, for each number of each shop, whether an order has it or not. They are in the memory of this
 * one program: a new start forgets them (docs/architecture/auth-flows.md, part 3).
 */
@Injectable()
export class WrongTries {
  /**
   * The moments of the tries that still count, the oldest first, under the fingerprint of each number. The one that was tried last
   * stands at the end. Never under the number: Node can keep a piece of a long text as a window onto all of it. Each shop has its
   * own: whoever invents numbers in one of them makes no other one forget.
   */
  private readonly triesOf = new Map<string, Map<string, number[]>>()
  private get tries() {
    const { address } = shopHere()
    const own = this.triesOf.get(address) ?? new Map<string, number[]>()
    this.triesOf.set(address, own)
    return own
  }

  /** Of how many numbers of this shop something is kept. */
  get size(): number {
    return this.tries.size
  }

  /**
   * Counts a try as a wrong one before anybody knows: many at the same moment would all come before the first one is judged. When
   * it was none, `takeBack` takes it away. Gives back until when this number has to wait, and then it counts nothing: so whoever
   * goes on trying makes the wait no longer. Null: it does not have to.
   */
  count(number: string, moment: Date): Date | null {
    const key = fingerprintOf(number)
    const now = moment.getTime()
    const counted = (this.tries.get(key) ?? []).filter((time) => time > now - WHILE)
    if (counted.length >= MOST) return new Date(counted[0]! + WHILE)
    this.tries.delete(key)
    this.tries.set(key, [...counted, now])
    // A map keeps the order in which its keys came.
    if (this.tries.size > NUMBERS) this.tries.delete(this.tries.keys().next().value!)
    return null
  }

  /** The try of this moment was not a wrong one. */
  takeBack(number: string, moment: Date): void {
    const key = fingerprintOf(number)
    const counted = this.tries.get(key) ?? []
    const at = counted.indexOf(moment.getTime())
    const left = counted.filter((_, place) => place !== at)
    if (left.length > 0) this.tries.set(key, left)
    else this.tries.delete(key)
  }
}
