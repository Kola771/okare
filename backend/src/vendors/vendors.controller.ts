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
import { VendorsService } from './vendors.service';
import { CreateVendorDto } from './dto/create-vendor.dto';
import { UpdateVendorDto } from './dto/update-vendor.dto';
import { UpdateMyVendorDto } from './dto/update-my-vendor.dto';
import { ImportVendorRowDto } from './dto/import-vendor-row.dto';
import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard';
import { RolesGuard } from '@/auth/guards/roles.guard';
import { Roles } from '@/auth/decorators/roles.decorator';
import { CurrentUser } from '@/auth/decorators/current-user.decorator';
import { Role, User } from '@/entities/user.entity';

/**
 * CRUD Vendeurs — /api/v1/vendors
 *
 * GET    /              → liste tous les vendeurs (ADMIN, FIELD_AGENT, SUPER_ADMIN)
 * GET    /me            → accueil du vendeur connecté (fiche, points, zones, contacts)
 * PATCH  /me            → modifier sa propre fiche
 * GET    /:id           → détail d'un vendeur (ADMIN, FIELD_AGENT, SUPER_ADMIN)
 * POST   /              → créer un vendeur (ADMIN, FIELD_AGENT, SUPER_ADMIN)
 * PATCH  /:id           → modifier un vendeur (ADMIN, FIELD_AGENT, SUPER_ADMIN)
 * DELETE /:id           → soft-delete un vendeur (SUPER_ADMIN uniquement)
 * PATCH  /:id/restore   → restaurer un vendeur supprimé (SUPER_ADMIN uniquement)
 */
@Controller('vendors')
@UseGuards(JwtAuthGuard, RolesGuard)
export class VendorsController {
  constructor(private readonly vendorsService: VendorsService) {}

  /** Liste tous les vendeurs actifs. ?q= filtre par nom ou téléphone. */
  @Get()
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.SUPER_ADMIN)
  findAll(@Query('q') q?: string) {
    return this.vendorsService.findAll(q);
  }

  /** Espace vendeur du compte connecté. L'équipe y a accès aussi (vue vide si elle n'a pas de fiche). */
  @Get('me')
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.VENDOR, Role.SUPER_ADMIN)
  getMe(@CurrentUser() user: User) {
    return this.vendorsService.getMe(user);
  }

  /** Le vendeur modifie son nom affiché et le nom du responsable. */
  @Patch('me')
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.VENDOR, Role.SUPER_ADMIN)
  updateMe(@Body() dto: UpdateMyVendorDto, @CurrentUser() user: User) {
    return this.vendorsService.updateMe(user, dto);
  }

  /** Récupère un vendeur par son UUID — réservé aux ADMIN, FIELD_AGENT et SUPER_ADMIN. */
  @Get(':id')
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.SUPER_ADMIN)
  findOne(@Param('id') id: string) {
    return this.vendorsService.findOne(id);
  }

  /** Crée un nouveau vendeur — réservé aux ADMIN, FIELD_AGENT et SUPER_ADMIN. Enregistre le créateur. */
  @Post()
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.SUPER_ADMIN)
  create(@Body() dto: CreateVendorDto, @CurrentUser() user: User) {
    return this.vendorsService.create(dto, user.id);
  }

  /**
   * Import en masse de vendeurs depuis un fichier XLS.
   *
   * Reçoit un tableau de lignes (parsées côté frontend) et crée chaque vendeur.
   * Le champ addedBy contient l'e-mail de la personne qui a amené le vendeur :
   * si un utilisateur avec cet e-mail existe, il est enregistré comme followedById.
   */
  @Post('import')
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.SUPER_ADMIN)
  bulkImport(@Body() rows: ImportVendorRowDto[], @CurrentUser() user: User) {
    return this.vendorsService.bulkImport(rows, user.id);
  }

  /** Modifie un vendeur — réservé aux ADMIN, FIELD_AGENT et SUPER_ADMIN. */
  @Patch(':id')
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.SUPER_ADMIN)
  update(@Param('id') id: string, @Body() dto: UpdateVendorDto) {
    return this.vendorsService.update(id, dto);
  }

  /** Soft-delete un vendeur — réservé au SUPER_ADMIN uniquement. */
  @Delete(':id')
  @Roles(Role.SUPER_ADMIN)
  remove(@Param('id') id: string) {
    return this.vendorsService.remove(id);
  }

  /** Restaure un vendeur supprimé — réservé au SUPER_ADMIN uniquement. */
  @Patch(':id/restore')
  @Roles(Role.SUPER_ADMIN)
  restore(@Param('id') id: string) {
    return this.vendorsService.restore(id);
  }
}
