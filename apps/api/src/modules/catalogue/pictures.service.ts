import { Injectable, RequestTimeoutException, ServiceUnavailableException } from '@nestjs/common'
import { Database, type Transaction } from '../../database/database.js'
import { shopHere } from '../../database/shop-pool.js'
import { BeingSaved } from '../../problem-details.js'
import { CatalogueRepository } from './catalogue.repository.js'
import type { AdminPicture } from './picture-answers.js'
import { makeSizes, type Width } from './picture-sizes.js'
import { PictureStore, type PictureFile } from './picture-store.js'
import { PicturesRepository } from './pictures.repository.js'

/** In the line, with the one that is being made. Each of them holds a whole file in the memory. */
const PLACES = 6
/** So many of them one shop may have at most, so that the others find a place too. */
const PLACES_OF_ONE_SHOP = PLACES / 2

/** The pictures of the colours: a row in the database, and files in the store. No row is ever there without its files. */
@Injectable()
export class PicturesService {
  /** The end of the line in which the pictures wait. */
  private last: Promise<unknown> = Promise.resolve()
  /** The shop of each that is in the line, with the one that is being made. */
  private readonly inLineNow: string[] = []

  constructor(
    private readonly database: Database,
    private readonly catalogue: CatalogueRepository,
    private readonly pictures: PicturesRepository,
    private readonly store: PictureStore,
  ) {}

  /**
   * Puts a picture at the end of a colour. It takes the bytes, wherever they come from. Null: no colour has this id.
   * `isAwaited` is asked when its turn comes: whoever has gone meanwhile was told nothing, and sends the picture again.
   */
  async add(colourId: string, sent: Buffer, isAwaited = () => true): Promise<AdminPicture | null> {
    if (!(await this.catalogue.hasColour(colourId))) return null
    const { width, height, files } = await this.inLine(() => {
      if (!isAwaited()) throw new RequestTimeoutException('Whoever sent this picture has gone.')
      return makeSizes(sent)
    })

    // First the files, then the row.
    const id = await this.pictures.newId()
    try {
      await this.store.write(id, sent, files)
      await this.database.save('', async (tx) => {
        await this.catalogue.holdProductOf(colourId, tx)
        await this.pictures.add({ id, colourId, width, height }, tx)
      })
    } catch (error) {
      if (error instanceof BeingSaved || !(await this.mayBeKept(id, colourId))) await this.store.takeAway(id)
      throw error
    }
    return { id, width, height }
  }

  /** One of its four files. Null: there is none. Whoever has the address may see it (decision 0028). */
  file(id: string, width: Width): Promise<PictureFile | null> {
    return this.store.read(id, width)
  }

  /** First the row, then the files. False: no picture has this id. */
  async takeAway(id: string): Promise<boolean> {
    const wasThere = await this.database.save('', async (tx) => {
      const colourId = await this.pictures.colourOf(id, tx)
      if (!colourId) return false
      // It waits for a save of the product, and a save for it. So no save writes to a picture that is gone.
      await this.catalogue.holdProductOf(colourId, tx)
      return await this.pictures.takeAway(id, tx)
    })
    // Also without a row: when the files could not go the first time, a second try takes them away.
    await this.store.takeAway(id)
    return wasThere
  }

  /**
   * The row can be there all the same, when only the answer of the database got lost. Then its files stay. Who holds the
   * product asks after that save is over. When nobody can say it, they stay too: no row may be without its files.
   */
  private async mayBeKept(id: string, colourId: string): Promise<boolean> {
    const isKept = async (tx: Transaction) => {
      await this.catalogue.holdProductOf(colourId, tx)
      return await this.pictures.isKept(id, tx)
    }
    return await this.database.save('', isKept).catch(() => true)
  }

  /**
   * One picture is made after the other. Each needs the memory of a whole photograph, and a thread of the few that also
   * read the files for everybody else. So all shops stand in one line. When it is full, or has enough of this shop, the next
   * one is refused (503).
   */
  private async inLine<Result>(work: () => Promise<Result>): Promise<Result> {
    const { address } = shopHere()
    const own = this.inLineNow.filter((shop) => shop === address).length
    if (this.inLineNow.length >= PLACES || own >= PLACES_OF_ONE_SHOP) {
      throw new ServiceUnavailableException('Too many pictures wait.')
    }
    this.inLineNow.push(address)
    const turn = this.last.then(work).finally(() => this.inLineNow.splice(this.inLineNow.indexOf(address), 1))
    this.last = turn.catch(() => undefined)
    return await turn
  }
}
