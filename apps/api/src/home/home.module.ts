import { Module } from '@nestjs/common'
import { CatalogueModule } from '../modules/catalogue/catalogue.module.js'
import { OrderModule } from '../modules/order/order.module.js'
import { PricingModule } from '../modules/pricing/pricing.module.js'
import { AdminHomeController } from './admin-home.controller.js'
import { HomeService } from './home.service.js'

@Module({
  imports: [CatalogueModule, OrderModule, PricingModule],
  controllers: [AdminHomeController],
  providers: [HomeService],
})
export class HomeModule {}
