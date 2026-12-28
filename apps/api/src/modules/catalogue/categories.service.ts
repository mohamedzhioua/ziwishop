import { Injectable } from '@nestjs/common'
import { Database, type Transaction } from '../../database/database.js'
import { MAIN_LANGUAGE } from '../../languages.js'
import { Refusal } from '../../problem-details.js'
import { categoryAddressFrom, freeAddress } from './address.js'
import type { Category, CategoryList, CategoryText } from './answers.js'
import { mainName, namesInAllLanguages } from './catalogue.service.js'
import { CategoriesRepository } from './categories.repository.js'
import { isTree, pathsOf } from './category-tree.js'

/** What staff say of a category: the one that it stands under, null at the top, and its names. */
interface SentCategory {
  parentId: string | null
  texts: CategoryText[]
}
type Tree = Awaited<ReturnType<CategoriesRepository['all']>>

@Injectable()
export class CategoriesService {
  constructor(
    private readonly database: Database,
    private readonly categories: CategoriesRepository,
  ) {}

  /** All of them in the order of the menu, each right after the one that it stands under. */
  async list(tx?: Transaction): Promise<CategoryList> {
    const categories = pathsOf(await this.categories.all(tx)).map((path) => {
      const { id, version, parentId, address, texts } = path.at(-1)!
      return { id, version, parentId, address, texts: namesInAllLanguages(texts) }
    })
    return { categories, mainLanguage: MAIN_LANGUAGE }
  }

  /** A new one comes last in its level. Its address is made here, once, from the names down to it. */
  async add({ parentId, texts }: SentCategory): Promise<Category> {
    return await this.change('/texts', async (tree, tx) => {
      refuseUnlessTree([...tree, { id: 'new', parentId }], parentId)
      const above = pathsOf(tree).find((path) => path.at(-1)!.id === parentId) ?? []
      const names = [...above, { texts }].map((one) => mainName(one)!)
      const address = await freeAddress(categoryAddressFrom(names), (address) =>
        tree.some((one) => one.address === address),
      )

      const id = await this.categories.add({ parentId, address, place: placeAfterAll(tree, parentId) }, tx)
      await this.categories.writeTexts(id, texts, tx)
      return (await this.one(id, tx))!
    })
  }

  /**
   * Keeps one as it was sent, if nobody has changed it since that version was opened. What stands below it moves along.
   * Null: none has this id.
   */
  async save(id: string, { version, parentId, texts }: SentCategory & { version: number }): Promise<Category | null> {
    return await this.change('/version', async (tree, tx) => {
      const stored = tree.find((one) => one.id === id)
      if (!stored) return null
      if (stored.version !== version) throw new Refusal([{ field: '/version', code: 'changed' }])
      refuseUnlessTree(
        tree.map((one) => (one.id === id ? { id, parentId } : one)),
        parentId,
      )

      const place = parentId === stored.parentId ? stored.place : placeAfterAll(tree, parentId)
      await this.categories.write(id, { version: version + 1, parentId, place }, tx)
      await this.categories.writeTexts(id, texts, tx)
      return await this.one(id, tx)
    })
  }

  /**
   * Keeps the order in which they were sent, in each level by itself: this is no way to move one to another level. They come
   * all, each in the version that was opened. So whoever sorts what somebody else has changed meanwhile is refused.
   */
  async saveOrder(sent: { id: string; version: number }[]): Promise<CategoryList> {
    return await this.change('/categories', async (tree, tx) => {
      const isAsOpened =
        sent.length === tree.length &&
        tree.every((stored) => sent.some(({ id, version }) => id === stored.id && version === stored.version))
      if (!isAsOpened) throw new Refusal([{ field: '/categories', code: 'changed' }])

      for (const parentId of new Set(tree.map((one) => one.parentId))) {
        const level = tree.filter((one) => one.parentId === parentId)
        const sorted = sent.flatMap(({ id }) => level.find((one) => one.id === id) ?? [])
        // The places of a level are given out anew. The version goes up only where this changes one.
        for (const [at, { id, version, place }] of sorted.entries()) {
          const next = level[at]!.place
          if (place !== next) await this.categories.write(id, { version: version + 1, place: next }, tx)
        }
      }
      return await this.list(tx)
    })
  }

  private async one(id: string, tx: Transaction): Promise<Category | null> {
    return (await this.list(tx)).categories.find((one) => one.id === id) ?? null
  }

  /**
   * One save of the tree at a time: `work` gets it as it still is when it writes. Two moves can each be right and together
   * make a circle, and neither writes a row of the other. So no version tells them apart, only this lock does.
   */
  private async change<Result>(field: string, work: (tree: Tree, tx: Transaction) => Promise<Result>): Promise<Result> {
    return await this.database.save(field, async (tx) => {
      await this.categories.lock(tx)
      return await work(await this.categories.all(tx), tx)
    })
  }
}

/** `changed` is the whole tree with one category that is new or moved. So what stands below that one counts as well. */
function refuseUnlessTree(changed: { id: string; parentId: string | null }[], parentId: string | null) {
  const isThere = parentId === null || changed.some(({ id }) => id === parentId)
  if (!isThere) throw new Refusal([{ field: '/parentId', code: 'unknown' }])
  if (!isTree(changed)) throw new Refusal([{ field: '/parentId', code: 'not-valid' }])
}

const placeAfterAll = (tree: Tree, parentId: string | null) =>
  1 + Math.max(0, ...tree.filter((one) => one.parentId === parentId).map(({ place }) => place))
