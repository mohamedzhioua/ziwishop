import { Module } from '@nestjs/common'
import { PricingRepository } from './pricing.repository.js'
import { PricingService } from './pricing.service.js'

@Module({ providers: [PricingRepository, PricingService], exports: [PricingService] })
export class PricingModule {}
