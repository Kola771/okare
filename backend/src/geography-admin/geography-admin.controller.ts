import { Controller, Get, UseGuards } from '@nestjs/common';
import { GeographyAdminService } from './geography-admin.service';
import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard';
import { RolesGuard } from '@/auth/guards/roles.guard';
import { Roles } from '@/auth/decorators/roles.decorator';
import { CurrentUser } from '@/auth/decorators/current-user.decorator';
import { Role, User } from '@/entities/user.entity';

/**
 * Géographie composée — /api/v1/admin/geography
 *
 * GET / → pays + villes + zones + quartiers avec compteurs (équipe) ; sans compteurs pour le vendeur.
 */
@Controller('admin/geography')
@UseGuards(JwtAuthGuard, RolesGuard)
export class GeographyAdminController {
  constructor(private readonly service: GeographyAdminService) {}

  @Get()
  @Roles(Role.ADMIN, Role.SUPER_ADMIN, Role.FIELD_AGENT, Role.VENDOR)
  async getGeography(@CurrentUser() user: User) {
    const geo = await this.service.getGeography();
    if (user.role !== Role.VENDOR) return geo;
    // Le vendeur choisit un lieu : il n'a pas à voir le nombre de points d'OKARE par ville et quartier.
    return {
      ...geo,
      cities: geo.cities.map((c) => ({ ...c, points: 0 })),
      neighborhoods: geo.neighborhoods.map((n) => ({ ...n, points: 0 })),
    };
  }
}
