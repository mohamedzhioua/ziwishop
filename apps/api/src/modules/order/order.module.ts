import { Module } from '@nestjs/common'
import { BagModule } from '../bag/bag.module.js'
import { CatalogueModule } from '../catalogue/catalogue.module.js'
import { StockModule } from '../stock/stock.module.js'
import { OrderRepository } from './order.repository.js'
import { OrderService } from './order.service.js'

@Module({
  imports: [BagModule, CatalogueModule, StockModule],
  providers: [OrderRepository, OrderService],
  exports: [OrderService],
})
export class OrderModule {}
