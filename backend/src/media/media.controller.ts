import 'multer';
import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  ParseFilePipe,
  MaxFileSizeValidator,
  FileTypeValidator,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { MediaService } from './media.service';
import { UpdateMediaDto } from './dto/update-media.dto';
import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard';
import { RolesGuard } from '@/auth/guards/roles.guard';
import { Roles } from '@/auth/decorators/roles.decorator';
import { CurrentUser } from '@/auth/decorators/current-user.decorator';
import { Role, User } from '@/entities/user.entity';
import { MediaOwner } from '@/entities/media.entity';

/**
 * CRUD Médias — /api/v1/media
 *
 * GET    /                              → liste tous les médias
 * GET    /owner/:ownerType/:ownerId     → médias d'un propriétaire (POS, vendeur…)
 * GET    /:id                           → détail d'un média
 * POST   /upload/:ownerType/:ownerId    → upload d'une image (max 10 Mo, JPEG/PNG/WebP/HEIC)
 * PATCH  /:id                           → modifier le statut / métadonnées
 * DELETE /:id                           → supprimer un média
 */
@Controller('media')
@UseGuards(JwtAuthGuard, RolesGuard)
export class MediaController {
  constructor(private readonly mediaService: MediaService) {}

  /** Liste tous les médias — réservé aux admins. */
  @Get()
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  findAll() {
    return this.mediaService.findAll();
  }

  /** Récupère les médias d'un propriétaire donné (type + ID). */
  @Get('owner/:ownerType/:ownerId')
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.VENDOR, Role.SUPER_ADMIN)
  findByOwner(
    @Param('ownerType') ownerType: MediaOwner,
    @Param('ownerId') ownerId: string,
  ) {
    return this.mediaService.findByOwner(ownerType, ownerId);
  }

  /** Récupère un média par son UUID. */
  @Get(':id')
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.VENDOR, Role.SUPER_ADMIN)
  findOne(@Param('id') id: string) {
    return this.mediaService.findOne(id);
  }

  /** Upload d'une image avec compression Sharp (3 variantes : thumb, medium, large). */
  @Post('upload/:ownerType/:ownerId')
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.VENDOR, Role.SUPER_ADMIN)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }))
  upload(
    @Param('ownerType') ownerType: MediaOwner,
    @Param('ownerId') ownerId: string,
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({ maxSize: 10 * 1024 * 1024 }),
          new FileTypeValidator({ fileType: /^image\/(jpeg|png|webp|heic|heif)$/ }),
        ],
      }),
    )
    file: Express.Multer.File,
    @CurrentUser() user: User,
  ) {
    return this.mediaService.upload(file, ownerType, ownerId, user.id);
  }

  /** Modifie un média (statut, métadonnées). */
  @Patch(':id')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  update(@Param('id') id: string, @Body() dto: UpdateMediaDto) {
    return this.mediaService.update(id, dto);
  }

  /** Supprime un média et ses fichiers associés. */
  @Delete(':id')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  remove(@Param('id') id: string) {
    return this.mediaService.remove(id);
  }
}
