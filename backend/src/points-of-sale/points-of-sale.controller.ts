import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Query,
  Body,
  UseGuards,
} from '@nestjs/common';
import { PointsOfSaleService } from './points-of-sale.service';
import { CreatePointOfSaleDto } from './dto/create-point-of-sale.dto';
import { UpdatePointOfSaleDto } from './dto/update-point-of-sale.dto';
import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard';
import { RolesGuard } from '@/auth/guards/roles.guard';
import { Roles } from '@/auth/decorators/roles.decorator';
import { CurrentUser } from '@/auth/decorators/current-user.decorator';
import { Role, User } from '@/entities/user.entity';

/**
 * CRUD Points de vente — /api/v1/points-of-sale
 *
 * GET    /                    → liste tous les POS
 * GET    /vendor/:vendorId    → POS d'un vendeur
 * GET    /:id                 → détail d'un POS
 * POST   /                    → créer un POS
 * PATCH  /:id                 → modifier un POS
 * DELETE /:id                 → soft-delete (SUPER_ADMIN)
 * PATCH  /:id/restore         → restaurer un POS supprimé (SUPER_ADMIN)
 */
@Controller('points-of-sale')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PointsOfSaleController {
  constructor(private readonly posService: PointsOfSaleService) {}

  /** Liste les points de vente. ?q= filtre par nom. ?includeDeleted=1 inclut les supprimés. */
  @Get()
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.SUPER_ADMIN)
  findAll(@Query('q') q?: string, @Query('includeDeleted') includeDeleted?: string) {
    return this.posService.findAll(q, includeDeleted === '1');
  }

  /** Récupère les POS d'un vendeur donné. */
  @Get('vendor/:vendorId')
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.VENDOR, Role.SUPER_ADMIN)
  findByVendor(@Param('vendorId') vendorId: string) {
    return this.posService.findByVendor(vendorId);
  }

  /** Récupère un point de vente par son UUID. */
  @Get(':id')
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.VENDOR, Role.SUPER_ADMIN)
  findOne(@Param('id') id: string) {
    return this.posService.findOne(id);
  }

  /** Crée un nouveau point de vente. Enregistre le créateur. */
  @Post()
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.VENDOR, Role.SUPER_ADMIN)
  create(@Body() dto: CreatePointOfSaleDto, @CurrentUser() user: User) {
    return this.posService.create(dto, user);
  }

  /** Modifie un point de vente existant. */
  @Patch(':id')
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.VENDOR, Role.SUPER_ADMIN)
  update(
    @Param('id') id: string,
    @Body() dto: UpdatePointOfSaleDto,
    @CurrentUser() user: User,
  ) {
    return this.posService.update(id, dto, user);
  }

  /** Soft-delete un point de vente — SUPER_ADMIN uniquement. */
  @Delete(':id')
  @Roles(Role.SUPER_ADMIN)
  remove(@Param('id') id: string, @CurrentUser() user: User) {
    return this.posService.remove(id, user);
  }

  /** Restaure un point de vente supprimé — SUPER_ADMIN uniquement. */
  @Patch(':id/restore')
  @Roles(Role.SUPER_ADMIN)
  restore(@Param('id') id: string, @CurrentUser() user: User) {
    return this.posService.restore(id, user);
  }
}
