import { Controller, Get, ServiceUnavailableException } from '@nestjs/common'
import { ApiOkResponse, ApiProperty } from '@nestjs/swagger'
import { Database } from '../database/database.js'
import { version } from '../version.js'

export class HealthLive {
  @ApiProperty({ type: String, enum: ['ok'] })
  status!: 'ok'

  @ApiProperty({ type: String, description: 'The version of the API package.' })
  version!: string
}

export class HealthReady {
  @ApiProperty({ type: String, enum: ['ok'] })
  status!: 'ok'
}

@Controller('health')
export class HealthController {
  constructor(private readonly database: Database) {}

  @Get('live')
  @ApiOkResponse({ type: HealthLive, description: 'The API is running.' })
  live(): HealthLive {
    return { status: 'ok', version }
  }

  @Get('ready')
  @ApiOkResponse({ type: HealthReady, description: 'The database answers. When it does not, the status is 503.' })
  async ready(): Promise<HealthReady> {
    try {
      await this.database.ping()
    } catch (cause) {
      throw new ServiceUnavailableException('The database does not answer.', { cause })
    }
    return { status: 'ok' }
  }
}
