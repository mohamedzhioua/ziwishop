import { Injectable } from '@nestjs/common'
import { Temporal } from 'temporal-polyfill'
import { COUNTRIES, type Country } from '../countries.js'
import { LowStockService } from '../modules/catalogue/low-stock.service.js'
import { SalesService } from '../modules/order/sales.service.js'
import { StaffOrdersService } from '../modules/order/staff-orders.service.js'
import { CountryRulesService } from '../modules/pricing/country-rules.service.js'
import type { HomeNumbers, HomeTasks, PeriodNumbers } from './answers.js'

const DAYS = 30

/** The first page of the admin. It works nothing out: each number comes from the part that owns it, as its page shows it. */
@Injectable()
export class HomeService {
  constructor(
    private readonly orders: StaffOrdersService,
    private readonly sales: SalesService,
    private readonly lowStock: LowStockService,
    private readonly rules: CountryRulesService,
  ) {}

  /** What waits for staff. */
  async tasks(): Promise<HomeTasks> {
    const [toDo, low, { countries }] = await Promise.all([
      this.orders.toDo(),
      this.lowStock.list(1, 1),
      this.rules.all(),
    ])
    const withoutRule = countries.filter(({ rule }) => rule === null).map(({ country }) => country)
    return { ...toDo, lowStock: low.total, withoutRule }
  }

  /**
   * How a country sells: today and the 29 days before it, and beside them the 30 days before those. Its own midnights
   * count. The second one ends at the same time of the day: a morning beside a whole day would always look bad.
   */
  async numbers(country: Country, moment: Date): Promise<HomeNumbers> {
    const { timeZone } = COUNTRIES[country]
    const end = Temporal.Instant.fromEpochMilliseconds(moment.getTime()).toZonedDateTimeISO(timeZone)
    const [now, before] = await Promise.all([
      this.until(end, country),
      this.until(end.subtract({ days: DAYS }), country),
    ])
    return { country, timeZone, now, before }
  }

  private async until(end: Temporal.ZonedDateTime, country: Country): Promise<PeriodNumbers> {
    const to = end.toPlainDate()
    const from = to.subtract({ days: DAYS - 1 })
    const first = from.toZonedDateTime(end.timeZoneId)
    const moments = [first, end].map(({ epochMilliseconds }) => new Date(epochMilliseconds)) as [Date, Date]
    return { from: from.toString(), to: to.toString(), ...(await this.sales.of(country, ...moments)) }
  }
}
