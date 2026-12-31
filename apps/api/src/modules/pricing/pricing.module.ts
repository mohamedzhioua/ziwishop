import { Module } from '@nestjs/common'
import { AdminCountriesController } from './admin-countries.controller.js'
import { CountryRulesRepository } from './country-rules.repository.js'
import { CountryRulesService } from './country-rules.service.js'
import { PricingRepository } from './pricing.repository.js'
import { PricingService } from './pricing.service.js'

@Module({
  controllers: [AdminCountriesController],
  providers: [PricingRepository, PricingService, CountryRulesRepository, CountryRulesService],
  exports: [PricingService, CountryRulesService],
})
export class PricingModule {}
