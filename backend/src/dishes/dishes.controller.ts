import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  UseGuards,
} from '@nestjs/common';
import { DishesService } from './dishes.service';
import { CreateDishDto } from './dto/create-dish.dto';
import { UpdateDishDto } from './dto/update-dish.dto';
import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard';
import { RolesGuard } from '@/auth/guards/roles.guard';
import { Roles } from '@/auth/decorators/roles.decorator';
import { CurrentUser } from '@/auth/decorators/current-user.decorator';
import { Role, User } from '@/entities/user.entity';

/**
 * CRUD Plats — /api/v1/dishes
 *
 * GET    /              → liste tous les plats
 * GET    /pos/:posId    → plats d'un point de vente
 * GET    /:id           → détail d'un plat
 * POST   /              → créer un plat
 * PATCH  /:id           → modifier un plat
 * DELETE /:id           → supprimer un plat
 */
@Controller('dishes')
@UseGuards(JwtAuthGuard, RolesGuard)
export class DishesController {
  constructor(private readonly dishesService: DishesService) {}

  /** Liste tous les plats — réservé aux admins. */
  @Get()
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  findAll() {
    return this.dishesService.findAll();
  }

  /** Récupère les plats d'un point de vente. */
  @Get('pos/:posId')
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.VENDOR, Role.SUPER_ADMIN)
  findByPos(@Param('posId') posId: string) {
    return this.dishesService.findByPos(posId);
  }

  /** Récupère un plat par son UUID. */
  @Get(':id')
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.VENDOR, Role.SUPER_ADMIN)
  findOne(@Param('id') id: string) {
    return this.dishesService.findOne(id);
  }

  /** Crée un nouveau plat. Enregistre le créateur. */
  @Post()
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.VENDOR, Role.SUPER_ADMIN)
  create(@Body() dto: CreateDishDto, @CurrentUser() user: User) {
    return this.dishesService.create(dto, user);
  }

  /** Modifie un plat existant. */
  @Patch(':id')
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.VENDOR, Role.SUPER_ADMIN)
  update(
    @Param('id') id: string,
    @Body() dto: UpdateDishDto,
    @CurrentUser() user: User,
  ) {
    return this.dishesService.update(id, dto, user);
  }

  /** Supprime un plat (soft delete). */
  @Delete(':id')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  remove(@Param('id') id: string, @CurrentUser() user: User) {
    return this.dishesService.remove(id, user);
  }
}
