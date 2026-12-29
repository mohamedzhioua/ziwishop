import { Module } from '@nestjs/common'
import { AdminStockController } from './admin-stock.controller.js'
import { StockRepository } from './stock.repository.js'
import { StockService } from './stock.service.js'

@Module({
  controllers: [AdminStockController],
  providers: [StockRepository, StockService],
  exports: [StockService],
})
export class StockModule {}
