import { Module } from '@nestjs/common'
import { BagModule } from '../bag/bag.module.js'
import { StockModule } from '../stock/stock.module.js'
import { OrderRepository } from './order.repository.js'
import { OrderService } from './order.service.js'
import { ShopLastOrderController } from './shop-last-order.controller.js'

@Module({
  imports: [BagModule, StockModule],
  controllers: [ShopLastOrderController],
  providers: [OrderRepository, OrderService],
  exports: [OrderService],
})
export class OrderModule {}
