import { Injectable } from '@nestjs/common'
import { COUNTRIES, type Country } from '../../countries.js'
import type { Language } from '../../languages.js'
import { PricingService } from '../pricing/pricing.service.js'
import type { SoldCategory } from './answers.js'
import { CatalogueRepository } from './catalogue.repository.js'
import { CatalogueService, TextsIn } from './catalogue.service.js'
import { CategoriesRepository } from './categories.repository.js'
import { pathsOf } from './category-tree.js'
import { pagesWith } from './country-pages.js'
import type { MenuCategory, ShopCategory } from './shop-category.js'

/** The categories as the shop shows them. Staff put a product into one, and it stands in all of those above as well. */
@Injectable()
export class ShopCategoriesService {
  constructor(
    private readonly catalogue: CatalogueService,
    private readonly products: CatalogueRepository,
    private readonly categories: CategoriesRepository,
    private readonly pricing: PricingService,
  ) {}

  /**
   * One category with a page of its products, also of those that are only in one below it. It is there without a product too.
   * Null: none has this address.
   */
  async category(
    address: string,
    country: Country,
    language: Language,
    page: number,
    size: number,
    moment: Date,
  ): Promise<ShopCategory | null> {
    const paths = pathsOf(await this.categories.all())
    const path = paths.find((path) => path.at(-1)!.address === address)
    if (!path) return null
    const { id, texts } = path.at(-1)!
    /** The ids of a category and of all below it. */
    const branch = (top: string) =>
      paths.filter((path) => path.some((one) => one.id === top)).map((path) => path.at(-1)!.id)

    const [list, filled] = await Promise.all([
      this.catalogue.shopList(country, language, page, size, moment, { categoryIds: branch(id) }),
      this.products.filledCategories(this.pricedIn(country, moment), branch(id)),
    ])
    const text = new TextsIn(language)
    const linksTo = (field: string, categories: typeof path) =>
      categories.map(({ address, texts }, at) => ({
        address,
        name: text.required(texts, 'name', `/${field}/${at}/name`),
      }))
    const below = paths
      .filter((path) => path.at(-2)?.id === id)
      .map((path) => path.at(-1)!)
      .filter((one) => branch(one.id).some((id) => filled.has(id)))
    return {
      ...list,
      address,
      name: text.required(texts, 'name', '/name'),
      above: linksTo('above', path.slice(0, -1)),
      below: linksTo('below', below),
      inMainLanguage: [...text.missing, ...list.inMainLanguage],
    }
  }

  /**
   * The first two levels of the tree, for the menu. Each entry leads to a product, if only to one further down. The paths
   * of the texts that came in the main language begin at this list: `/0/below/1/name`.
   */
  async menu(
    country: Country,
    language: Language,
    moment: Date,
  ): Promise<{ categories: MenuCategory[]; inMainLanguage: string[] }> {
    const [all, filled] = await Promise.all([
      this.categories.all(),
      this.products.filledCategories(this.pricedIn(country, moment)),
    ])
    const paths = pathsOf(all)
    const leading = new Set(paths.filter((path) => filled.has(path.at(-1)!.id)).flat())
    const text = new TextsIn(language)
    const linkTo = ({ address, texts }: (typeof all)[number], path: string) => ({
      address,
      name: text.required(texts, 'name', `${path}/name`),
    })
    const under = (parentId: string | null) => all.filter((one) => one.parentId === parentId && leading.has(one))
    const categories = under(null).map((top, at) => ({
      ...linkTo(top, `/${at}`),
      below: under(top.id).map((one, place) => linkTo(one, `/${at}/below/${place}`)),
    }))
    return { categories, inMainLanguage: text.missing }
  }

  /** Every category that shows something at `moment`, in the order of the menu, with its pages in each country. */
  async addresses(moment: Date): Promise<SoldCategory[]> {
    const countries = Object.keys(COUNTRIES) as Country[]
    const [all, ...sold] = await Promise.all([
      this.categories.all(),
      ...countries.map((country) => this.products.productsInCategories(this.pricedIn(country, moment))),
    ])
    const paths = pathsOf(all)
    // A product can be in several categories of one branch. In the list of the one above them it stands once.
    const shown = sold.map((rows) => {
      const products = new Map(all.map(({ id }) => [id, new Set<string>()]))
      const wayTo = new Map(paths.map((path) => [path.at(-1)!.id, path]))
      for (const { categoryId, productId } of rows) {
        for (const { id } of wayTo.get(categoryId) ?? []) products.get(id)!.add(productId)
      }
      return products
    })
    return paths
      .map((path) => path.at(-1)!)
      .map(({ id, address }) => ({ address, lists: pagesWith(shown.map((products) => products.get(id)!.size)) }))
      .filter(({ lists }) => lists.length > 0)
  }

  private pricedIn(country: Country, moment: Date) {
    return this.pricing.variantsWithPrice(COUNTRIES[country].currency, moment)
  }
}
