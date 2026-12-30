import { Module } from '@nestjs/common'
import { BagModule } from '../bag/bag.module.js'
import { StockModule } from '../stock/stock.module.js'
import { OrderRepository } from './order.repository.js'
import { OrderService } from './order.service.js'

@Module({
  imports: [BagModule, StockModule],
  providers: [OrderRepository, OrderService],
  exports: [OrderService],
})
export class OrderModule {}
