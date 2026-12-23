import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  UseGuards,
} from '@nestjs/common';
import { FavoritesService } from './favorites.service';
import { CreateFavoriteDto } from './dto/create-favorite.dto';
import { UpdateFavoriteDto } from './dto/update-favorite.dto';
import { CatalogService } from '@/catalog/catalog.service';
import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard';
import { RolesGuard } from '@/auth/guards/roles.guard';
import { Roles } from '@/auth/decorators/roles.decorator';
import { CurrentUser } from '@/auth/decorators/current-user.decorator';
import { Role, User } from '@/entities/user.entity';

/**
 * CRUD — /api/v1/favorites
 *
 * GET (mes favoris) / POST / DELETE :posId — gestion des favoris client
 */
@Controller('favorites')
@UseGuards(JwtAuthGuard, RolesGuard)
export class FavoritesController {
  constructor(
    private readonly service: FavoritesService,
    private readonly catalog: CatalogService,
  ) {}

  @Get()
  @Roles(Role.CLIENT, Role.VENDOR, Role.ADMIN, Role.SUPER_ADMIN)
  findMine(@CurrentUser() user: User) {
    return this.service.findByUser(user.id);
  }

  @Get('today')
  @Roles(Role.CLIENT, Role.VENDOR, Role.ADMIN, Role.SUPER_ADMIN)
  async today(
    @CurrentUser() user: User,
    @Query('lat') lat?: string,
    @Query('lng') lng?: string,
  ) {
    const favs = await this.service.findByUser(user.id);
    const posIds = favs.map((f) => f.posId);
    const notifyMap = new Map(favs.map((f) => [f.posId, f.notifyDaily]));
    const viewer = lat && lng ? { lat: Number(lat), lng: Number(lng) } : null;
    return this.catalog.favoritesToday(posIds, notifyMap, viewer);
  }

  @Post()
  @Roles(Role.CLIENT, Role.VENDOR, Role.ADMIN, Role.SUPER_ADMIN)
  create(@Body() dto: CreateFavoriteDto, @CurrentUser() user: User) {
    return this.service.create(dto, user.id);
  }

  @Patch(':posId')
  @Roles(Role.CLIENT, Role.VENDOR, Role.ADMIN, Role.SUPER_ADMIN)
  update(
    @Param('posId') posId: string,
    @Body() dto: UpdateFavoriteDto,
    @CurrentUser() user: User,
  ) {
    return this.service.update(user.id, posId, dto);
  }

  @Delete(':posId')
  @Roles(Role.CLIENT, Role.VENDOR, Role.ADMIN, Role.SUPER_ADMIN)
  remove(@Param('posId') posId: string, @CurrentUser() user: User) {
    return this.service.remove(user.id, posId);
  }
}
