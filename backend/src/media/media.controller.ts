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
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import { randomUUID } from 'crypto';
import { MediaService } from './media.service';
import { StorageService } from './storage.service';
import { UpdateMediaDto } from './dto/update-media.dto';
import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard';
import { RolesGuard } from '@/auth/guards/roles.guard';
import { Roles } from '@/auth/decorators/roles.decorator';
import { CurrentUser } from '@/auth/decorators/current-user.decorator';
import { Role, User } from '@/entities/user.entity';
import { MediaOwner } from '@/entities/media.entity';

const ALLOWED_MIME = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/avif', 'image/heic', 'image/heif'];

@Controller('media')
@UseGuards(JwtAuthGuard, RolesGuard)
export class MediaController {
  constructor(
    private readonly mediaService: MediaService,
    private readonly storage: StorageService,
  ) {}

  @Get()
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  findAll() {
    return this.mediaService.findAll();
  }

  @Get('owner/:ownerType/:ownerId')
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.VENDOR, Role.SUPER_ADMIN)
  findByOwner(
    @Param('ownerType') ownerType: MediaOwner,
    @Param('ownerId') ownerId: string,
  ) {
    return this.mediaService.findByOwner(ownerType, ownerId);
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.VENDOR, Role.SUPER_ADMIN)
  findOne(@Param('id') id: string) {
    return this.mediaService.findOne(id);
  }

  @Post('upload/:ownerType/:ownerId')
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.VENDOR, Role.SUPER_ADMIN)
  @UseInterceptors(FileInterceptor('file', {
    storage: diskStorage({
      destination: (req, _file, cb) => {
        const ownerType = String(req.params.ownerType ?? 'misc').toLowerCase();
        const id = randomUUID();
        const dir = join(process.cwd(), 'uploads', ownerType, id);
        (req as any).__uploadDir = dir;
        (req as any).__uploadId = id;
        const { mkdirSync, existsSync } = require('fs');
        if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
        cb(null, dir);
      },
      filename: (_req, file, cb) => {
        const ext = extname(file.originalname) || '.jpg';
        cb(null, `original${ext}`);
      },
    }),
    limits: { fileSize: 10 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      if (!ALLOWED_MIME.includes(file.mimetype)) {
        return cb(new BadRequestException('Format image non supporté.') as any, false);
      }
      cb(null, true);
    },
  }))
  upload(
    @Param('ownerType') ownerType: MediaOwner,
    @Param('ownerId') ownerId: string,
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() user: User,
  ) {
    if (!file) throw new BadRequestException('Aucun fichier reçu.');
    return this.mediaService.upload(file, ownerType, ownerId, user);
  }

  @Patch(':id')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  update(@Param('id') id: string, @Body() dto: UpdateMediaDto, @CurrentUser() user: User) {
    return this.mediaService.update(id, dto, user);
  }

  @Delete(':id')
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.VENDOR, Role.SUPER_ADMIN)
  remove(@Param('id') id: string, @CurrentUser() user: User) {
    return this.mediaService.remove(id, user);
  }
}
