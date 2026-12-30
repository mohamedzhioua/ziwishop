import { Injectable } from '@nestjs/common'
import { COUNTRIES, type Country } from '../../countries.js'
import type { Language } from '../../languages.js'
import { PricingService } from '../pricing/pricing.service.js'
import type { SoldCollection } from './answers.js'
import { CatalogueRepository } from './catalogue.repository.js'
import { CatalogueService, TextsIn } from './catalogue.service.js'
import { CollectionsRepository } from './collections.repository.js'
import { pagesWith } from './country-pages.js'
import type { ShopCollection } from './shop-collection.js'

/** The collections as the shop shows them. */
@Injectable()
export class ShopCollectionsService {
  constructor(
    private readonly catalogue: CatalogueService,
    private readonly products: CatalogueRepository,
    private readonly collections: CollectionsRepository,
    private readonly pricing: PricingService,
  ) {}

  /** One collection with a page of its products. It is there without a product too. Null: none has this address. */
  async collection(
    address: string,
    country: Country,
    language: Language,
    page: number,
    size: number,
    moment: Date,
  ): Promise<ShopCollection | null> {
    const found = (await this.collections.all()).find((one) => one.address === address)
    if (!found) return null
    const list = await this.catalogue.shopList(country, language, page, size, moment, { collectionId: found.id })
    const text = new TextsIn(language)
    const name = text.required(found.texts, 'name', '/name')
    return { ...list, address, name, inMainLanguage: [...text.missing, ...list.inMainLanguage] }
  }

  /** Every collection that shows something at `moment`, in the order of staff, with its pages in each country. */
  async addresses(moment: Date): Promise<SoldCollection[]> {
    const [all, ...sold] = await Promise.all([
      this.collections.all(),
      ...Object.values(COUNTRIES).map(({ currency }) =>
        this.products.collectionsOfProducts(this.pricing.variantsWithPrice(currency, moment)),
      ),
    ])
    return all
      .map(({ id, address }) => ({
        address,
        lists: pagesWith(sold.map((ofProducts) => ofProducts.filter((one) => one === id).length)),
      }))
      .filter(({ lists }) => lists.length > 0)
  }
}
