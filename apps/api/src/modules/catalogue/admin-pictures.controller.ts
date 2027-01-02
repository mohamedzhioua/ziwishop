import {
  Body,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  Post,
  Req,
  Res,
  UnsupportedMediaTypeException,
  type StreamableFile,
} from '@nestjs/common'
import { ApiBody, ApiConsumes, ApiCreatedResponse, ApiNoContentResponse } from '@nestjs/swagger'
import { z } from 'zod'
import { PICTURE_TYPES } from '../../check-values.js'
import { AdminRoutes } from '../../shops/routes.js'
import { ApiPictureFile, oneFile, pictureId, sendFile, type Reply } from './picture-answer.js'
import { AdminPicture } from './picture-answers.js'
import { PicturesService } from './pictures.service.js'

const oneColour = z.object({ id: z.uuid() })
const onePicture = z.object({ id: pictureId })

@AdminRoutes()
export class AdminPicturesController {
  constructor(private readonly pictures: PicturesService) {}

  // One picture is the whole body of one request (decision 0028).
  @Post('colours/:id/pictures')
  @ApiConsumes(...PICTURE_TYPES)
  @ApiBody({ schema: { type: 'string', format: 'binary' }, description: 'The file itself: at most 20 MB.' })
  @ApiCreatedResponse({ type: AdminPicture, description: 'The new picture, the last one of its colour.' })
  async add(
    @Param({ schema: oneColour }) { id }: z.infer<typeof oneColour>,
    @Body() sent: unknown,
    @Req() { socket }: { socket: { destroyed: boolean } },
  ): Promise<AdminPicture> {
    if (!Buffer.isBuffer(sent)) throw new UnsupportedMediaTypeException()
    const picture = await this.pictures.add(id, sent, () => !socket.destroyed)
    if (!picture) throw new NotFoundException('No colour has this id.')
    return picture
  }

  @Delete('pictures/:id')
  @HttpCode(204)
  @ApiNoContentResponse({ description: 'The picture is gone, and so are its files.' })
  async takeAway(@Param({ schema: onePicture }) { id }: z.infer<typeof onePicture>): Promise<void> {
    if (!(await this.pictures.takeAway(id))) throw new NotFoundException('No picture has this id.')
  }

  @Get('pictures/:id/:width.webp')
  @ApiPictureFile()
  async file(
    @Param({ schema: oneFile }) { id, width }: z.infer<typeof oneFile>,
    @Res({ passthrough: true }) reply: Reply,
  ): Promise<StreamableFile> {
    // Once there is a sign-in, a store between the API and the browser must not hand it to anybody else.
    return sendFile(await this.pictures.file(id, width), reply, 'private')
  }
}
