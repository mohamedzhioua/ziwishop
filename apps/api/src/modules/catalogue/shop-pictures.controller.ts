import { Get, Param, Res, type StreamableFile } from '@nestjs/common'
import type { z } from 'zod'
import { ShopRoutes } from '../../shops/routes.js'
import { ApiPictureFile, oneFile, sendFile, type Reply } from './picture-answer.js'
import { PicturesService } from './pictures.service.js'

@ShopRoutes('pictures')
export class ShopPicturesController {
  constructor(private readonly pictures: PicturesService) {}

  @Get(':id/:width.webp')
  @ApiPictureFile()
  async file(
    @Param({ schema: oneFile }) { id, width }: z.infer<typeof oneFile>,
    @Res({ passthrough: true }) reply: Reply,
  ): Promise<StreamableFile> {
    return sendFile(await this.pictures.file(id, width), reply, 'public')
  }
}
