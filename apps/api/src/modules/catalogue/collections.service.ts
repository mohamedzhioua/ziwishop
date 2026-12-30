import { Injectable } from '@nestjs/common'
import { Database, type Transaction } from '../../database/database.js'
import { MAIN_LANGUAGE } from '../../languages.js'
import { Refusal } from '../../problem-details.js'
import { collectionAddressFrom, freeAddress } from './address.js'
import type { Collection, CollectionList, CollectionText } from './answers.js'
import { mainName, namesInAllLanguages } from './catalogue.service.js'
import { CollectionsRepository } from './collections.repository.js'
import { areAsOpened, newPlaces, placeAfterAll } from './places.js'

type Stored = Awaited<ReturnType<CollectionsRepository['all']>>

@Injectable()
export class CollectionsService {
  constructor(
    private readonly database: Database,
    private readonly collections: CollectionsRepository,
  ) {}

  /** All of them, in the order of staff. */
  async list(tx?: Transaction): Promise<CollectionList> {
    const collections = (await this.collections.all(tx)).map(({ id, version, address, texts }) => ({
      id,
      version,
      address,
      texts: namesInAllLanguages(texts),
    }))
    return { collections, mainLanguage: MAIN_LANGUAGE }
  }

  /** A new one comes last. Its address is made here, once, from its name in the main language. */
  async add(texts: CollectionText[]): Promise<Collection> {
    return await this.change('/texts', async (stored, tx) => {
      const address = await freeAddress(collectionAddressFrom(mainName({ texts })!), (address) =>
        stored.some((one) => one.address === address),
      )
      const id = await this.collections.add({ address, place: placeAfterAll(stored) }, tx)
      await this.collections.writeTexts(id, texts, tx)
      return (await this.one(id, tx))!
    })
  }

  /** Keeps one as it was sent, if nobody has changed it since that version was opened. Null: none has this id. */
  async save(id: string, { version, texts }: { version: number; texts: CollectionText[] }): Promise<Collection | null> {
    return await this.change('/version', async (stored, tx) => {
      const opened = stored.find((one) => one.id === id)
      if (!opened) return null
      if (opened.version !== version) throw new Refusal([{ field: '/version', code: 'changed' }])

      await this.collections.write(id, { version: version + 1 }, tx)
      await this.collections.writeTexts(id, texts, tx)
      return await this.one(id, tx)
    })
  }

  /** Keeps the order in which they were sent. They come all, each in the version that was opened. */
  async saveOrder(sent: { id: string; version: number }[]): Promise<CollectionList> {
    return await this.change('/collections', async (stored, tx) => {
      if (!areAsOpened(sent, stored)) throw new Refusal([{ field: '/collections', code: 'changed' }])
      for (const { id, ...change } of newPlaces(sent, stored)) await this.collections.write(id, change, tx)
      return await this.list(tx)
    })
  }

  private async one(id: string, tx: Transaction): Promise<Collection | null> {
    return (await this.list(tx)).collections.find((one) => one.id === id) ?? null
  }

  /** One save at a time: `work` gets the list as it still is when it writes. The order and the addresses belong to all of it. */
  private async change<Result>(
    field: string,
    work: (stored: Stored, tx: Transaction) => Promise<Result>,
  ): Promise<Result> {
    return await this.database.save(field, async (tx) => {
      await this.collections.lock(tx)
      return await work(await this.collections.all(tx), tx)
    })
  }
}
