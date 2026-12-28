import { Injectable } from '@nestjs/common'
import { Database, type Transaction } from '../../database/database.js'
import type { Fit, Model, Share } from './facts-answers.js'
import type { Model as SentModel, SentFacts } from './facts.js'
import { fibreCodes } from './fibres.js'

/** What is known about a product besides its texts, its colours and its sizes. */
export interface StoredFacts {
  fit: Fit | null
  origin: string | null
  /** The biggest share first. Of two that are equal, the one that stands first in the list of fibres. */
  fabric: Share[]
  lining: Share[]
  /** The care by language, only where there is a text. */
  care: Map<string, string>
  /** The model by the id of the colour, only where there is one. */
  models: Map<string, Model & { size: string }>
}

const biggestFirst = (one: Share, other: Share) =>
  other.percent - one.percent || fibreCodes.indexOf(one.fibre) - fibreCodes.indexOf(other.fibre)

/** What this part of a product is made of: `main` or `lining`. */
export const sharesOf = (fabric: (Share & { part: string })[], asked: string): Share[] =>
  fabric
    .filter(({ part }) => part === asked)
    .map(({ fibre, percent }) => ({ fibre, percent }))
    .toSorted(biggestFirst)

/** The only code that reads or writes the facts of a product, in the tables of the product, its texts and its colours. */
@Injectable()
export class FactsRepository {
  constructor(private readonly database: Database) {}

  /** The facts of a product that is there. */
  async of(productId: string, tx?: Transaction): Promise<StoredFacts> {
    const { orm } = tx ?? this.database.client
    const product = await orm.public.Product.where({ id: productId })
      .select('fit', 'origin')
      .include('fabric')
      .include('texts', (text) => text.select('language', 'care'))
      .include('colours', (colour) =>
        colour.select('id', 'modelHeight', 'modelSizeId').include('modelSize', (size) => size.select('name')),
      )
      .firstOrThrow()
    return {
      // Only a checked fit is ever written.
      fit: product.fit as Fit | null,
      origin: product.origin,
      fabric: sharesOf(product.fabric, 'main'),
      lining: sharesOf(product.fabric, 'lining'),
      care: new Map(product.texts.flatMap(({ language, care }) => (care ? [[language, care]] : []))),
      models: new Map(
        product.colours.flatMap(({ id, modelHeight: height, modelSizeId: sizeId, modelSize }) =>
          height !== null && sizeId && modelSize ? [[id, { height, sizeId, size: modelSize.name }]] : [],
        ),
      ),
    }
  }

  /** Writes what a save says. The texts and the colours of the product are there already. What is `undefined` stays. */
  async write(
    productId: string,
    facts: SentFacts | undefined,
    colours: { id: string; model?: SentModel }[],
    tx: Transaction,
  ) {
    const { Product, ProductText, Fabric, Colour } = tx.orm.public
    if (facts) {
      const { fit, origin, fabric, lining, care } = facts
      await Product.where({ id: productId }).updateAndCount({ fit, origin })
      for (const { language, text } of care) {
        await ProductText.where({ productId, language }).updateAndCount({ care: text })
      }
      await Fabric.where({ productId }).deleteAll()
      const rows = Object.entries({ main: fabric, lining }).flatMap(([part, shares]) =>
        shares.map((share) => ({ ...share, productId, part })),
      )
      if (rows.length > 0) await Fabric.createAll(rows)
    }
    for (const { id, model } of colours) {
      if (model === undefined) continue
      const modelIs = { modelHeight: model?.height ?? null, modelSizeId: model?.sizeId ?? null }
      await Colour.where({ id }).updateAndCount(modelIs)
    }
  }
}
