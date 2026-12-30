import { Module } from '@nestjs/common'
import { CatalogueModule } from '../catalogue/catalogue.module.js'
import { PricingModule } from '../pricing/pricing.module.js'
import { StockModule } from '../stock/stock.module.js'
import { BagRepository } from './bag.repository.js'
import { BagService } from './bag.service.js'
import { ShopBagController } from './shop-bag.controller.js'

@Module({
  imports: [CatalogueModule, PricingModule, StockModule],
  controllers: [ShopBagController],
  providers: [BagRepository, BagService],
  exports: [BagService],
})
export class BagModule {}
