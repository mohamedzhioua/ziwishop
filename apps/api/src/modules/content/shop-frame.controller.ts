import { Get, Query } from '@nestjs/common'
import { ApiOkResponse } from '@nestjs/swagger'
import { z } from 'zod'
import { country, language } from '../../check-values.js'
import { MAIN_LANGUAGE } from '../../languages.js'
import { ShopRoutes } from '../../shops/routes.js'
import { CatalogueService } from '../catalogue/catalogue.service.js'
import { ShopCategoriesService } from '../catalogue/shop-categories.service.js'
import { BarService } from './bar.service.js'
import { ShopFrame } from './shop-frame.js'

const query = z.object({ country, language })

@ShopRoutes('frame')
export class ShopFrameController {
  constructor(
    private readonly catalogue: CatalogueService,
    private readonly categories: ShopCategoriesService,
    private readonly bar: BarService,
  ) {}

  @Get()
  @ApiOkResponse({
    type: ShopFrame,
    description: 'What stands around every page of the country: the bar on top and the menu.',
  })
  async one(@Query({ schema: query }) { country, language }: z.infer<typeof query>): Promise<ShopFrame> {
    const now = new Date()
    const [newProducts, { categories, inMainLanguage }, bar] = await Promise.all([
      this.catalogue.newTotal(country, now),
      this.categories.menu(country, language, now),
      this.bar.inShop(country, language),
    ])
    return {
      menu: { hasNew: newProducts > 0, categories },
      bar: bar.text,
      mainLanguage: MAIN_LANGUAGE,
      inMainLanguage: [
        ...inMainLanguage.map((path) => `/menu/categories${path}`),
        ...(bar.isInMainLanguage ? ['/bar'] : []),
      ],
    }
  }
}
