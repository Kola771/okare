import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Query,
  Body,
  HttpCode,
  UseGuards,
} from '@nestjs/common';
import { PointsOfSaleService } from './points-of-sale.service';
import { CreatePointOfSaleDto } from './dto/create-point-of-sale.dto';
import { UpdatePointOfSaleDto } from './dto/update-point-of-sale.dto';
import { ModeratePosDto } from './dto/moderate-pos.dto';
import { CheckDuplicatesDto } from './dto/check-duplicates.dto';
import { CheckNameDto } from './dto/check-name.dto';
import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard';
import { RolesGuard } from '@/auth/guards/roles.guard';
import { ScopeService } from '@/scope/scope.service';
import { Roles } from '@/auth/decorators/roles.decorator';
import { CurrentUser } from '@/auth/decorators/current-user.decorator';
import { Role, User } from '@/entities/user.entity';

/**
 * CRUD Points de vente — /api/v1/points-of-sale
 *
 * GET    /                    → liste tous les POS
 * GET    /vendor/:vendorId    → POS d'un vendeur
 * GET    /:id                 → détail d'un POS
 * GET    /:id/managed         → vue de gestion (statut du jour, contacts, plat du jour, note…)
 * POST   /check-duplicates    → points qui existent peut-être déjà
 * POST   /check-name          → nom libre pour ce vendeur (et cette zone) ?
 * POST   /:id/moderate        → mettre en attente, publier, suspendre, réactiver, archiver
 * POST   /                    → créer un POS
 * PATCH  /:id                 → modifier un POS
 * DELETE /:id                 → soft-delete (vendeur du point, agent de la zone, admin)
 * PATCH  /:id/restore         → restaurer un POS supprimé (SUPER_ADMIN)
 */
@Controller('points-of-sale')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PointsOfSaleController {
  constructor(
    private readonly posService: PointsOfSaleService,
    private readonly scope: ScopeService,
  ) {}

  /** Liste les points de vente (un agent ne voit que ses zones). ?q= filtre par nom. ?includeDeleted=1 inclut les supprimés. */
  @Get()
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.SUPER_ADMIN)
  async findAll(
    @CurrentUser() user: User,
    @Query('q') q?: string,
    @Query('includeDeleted') includeDeleted?: string,
  ) {
    return this.posService.findAll(q, includeDeleted === '1', await this.scope.visibleZoneIds(user));
  }

  /** Récupère les POS d'un vendeur donné. */
  @Get('vendor/:vendorId')
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.VENDOR, Role.SUPER_ADMIN)
  async findByVendor(@Param('vendorId') vendorId: string, @CurrentUser() user: User) {
    await this.scope.assertVendor(user, vendorId);
    return this.posService.findByVendor(vendorId, await this.scope.visibleZoneIds(user));
  }

  /** Récupère un point de vente par son UUID. */
  @Get(':id')
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.VENDOR, Role.SUPER_ADMIN)
  async findOne(@Param('id') id: string, @CurrentUser() user: User) {
    await this.scope.assertPos(user, id, 'pos.update');
    return this.posService.findOne(id);
  }

  /** Vue de gestion d'un point : mêmes données pour le vendeur, l'agent et l'admin. */
  @Get(':id/managed')
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.VENDOR, Role.SUPER_ADMIN)
  async findManaged(@Param('id') id: string, @CurrentUser() user: User) {
    await this.scope.assertPos(user, id, 'pos.update');
    return this.posService.findManaged(id);
  }

  /** Noms des points qui ressemblent à celui qu'on s'apprête à créer (simple avertissement, 12.1). */
  @Post('check-duplicates')
  @HttpCode(200)
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.VENDOR, Role.SUPER_ADMIN)
  checkDuplicates(@Body() dto: CheckDuplicatesDto) {
    return this.posService.checkDuplicates(dto);
  }

  /** Le nom est-il utilisable ? Appelé pendant la saisie, avant de passer à l'étape suivante. */
  @Post('check-name')
  @HttpCode(200)
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.VENDOR, Role.SUPER_ADMIN)
  async checkName(@Body() dto: CheckNameDto, @CurrentUser() user: User) {
    const vendorId = user.role === Role.VENDOR ? await this.scope.ownVendorId(user) : dto.vendorId;
    return this.posService.checkName(user, dto.name, vendorId, dto.zoneId);
  }

  /** Change le statut d'un point. Suspendre et réactiver sont réservés aux admins. */
  @Post(':id/moderate')
  @HttpCode(200)
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.VENDOR, Role.SUPER_ADMIN)
  async moderate(@Param('id') id: string, @Body() dto: ModeratePosDto, @CurrentUser() user: User) {
    const adminOnly = dto.action === 'suspend' || dto.action === 'reactivate';
    await this.scope.assertPos(user, id, adminOnly ? 'pos.moderate' : 'pos.update');
    return this.posService.moderate(id, dto, user);
  }

  /** Crée un nouveau point de vente. Enregistre le créateur. */
  @Post()
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.VENDOR, Role.SUPER_ADMIN)
  async create(@Body() dto: CreatePointOfSaleDto, @CurrentUser() user: User) {
    await this.scope.assertPermission(user, 'pos.create');
    // Un vendeur crée toujours sur sa propre fiche, retrouvée à partir de son compte.
    if (user.role === Role.VENDOR) dto.vendorId = await this.scope.ownVendorId(user);
    await this.scope.assertZone(user, dto.zoneId);
    return this.posService.create(dto, user);
  }

  /** Modifie un point de vente existant. */
  @Patch(':id')
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.VENDOR, Role.SUPER_ADMIN)
  async update(
    @Param('id') id: string,
    @Body() dto: UpdatePointOfSaleDto,
    @CurrentUser() user: User,
  ) {
    await this.scope.assertPos(user, id, 'pos.update');
    if (dto.zoneId) await this.scope.assertZone(user, dto.zoneId);
    return this.posService.update(id, dto, user);
  }

  /** Soft-delete un point de vente, restaurable pendant 30 jours. */
  @Delete(':id')
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.VENDOR, Role.SUPER_ADMIN)
  async remove(@Param('id') id: string, @CurrentUser() user: User) {
    await this.scope.assertPos(user, id, 'pos.update');
    return this.posService.remove(id, user);
  }

  /** Restaure un point de vente supprimé — SUPER_ADMIN uniquement. */
  @Patch(':id/restore')
  @Roles(Role.SUPER_ADMIN)
  restore(@Param('id') id: string, @CurrentUser() user: User) {
    return this.posService.restore(id, user);
  }
}
