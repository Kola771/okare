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
import { DailySpecialsService } from './daily-specials.service';
import { CreateDailySpecialDto } from './dto/create-daily-special.dto';
import { UpdateDailySpecialDto } from './dto/update-daily-special.dto';
import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard';
import { RolesGuard } from '@/auth/guards/roles.guard';
import { Roles } from '@/auth/decorators/roles.decorator';
import { CurrentUser } from '@/auth/decorators/current-user.decorator';
import { Role, User } from '@/entities/user.entity';

/**
 * CRUD Plats du jour — /api/v1/daily-specials
 *
 * GET    /pos/:posId                → spéciaux d'un POS
 * GET    /pos/:posId/date/:date     → spéciaux d'un POS à une date
 * GET    /:id                       → détail
 * POST   /                          → créer un spécial
 * PATCH  /:id                       → modifier
 * DELETE /:id                       → supprimer
 */
@Controller('daily-specials')
@UseGuards(JwtAuthGuard, RolesGuard)
export class DailySpecialsController {
  constructor(private readonly service: DailySpecialsService) {}

  /** Récupère les plats du jour d'un point de vente. */
  @Get('pos/:posId')
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.VENDOR, Role.SUPER_ADMIN)
  findByPos(@Param('posId') posId: string) {
    return this.service.findByPos(posId);
  }

  /** Récupère les plats du jour d'un POS à une date précise. */
  @Get('pos/:posId/date/:date')
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.VENDOR, Role.SUPER_ADMIN)
  findByDate(
    @Param('posId') posId: string,
    @Param('date') date: string,
  ) {
    return this.service.findByDate(posId, date);
  }

  /** Récupère un plat du jour par son UUID. */
  @Get(':id')
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.VENDOR, Role.SUPER_ADMIN)
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  /** Crée un nouveau plat du jour. */
  @Post()
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.VENDOR, Role.SUPER_ADMIN)
  create(@Body() dto: CreateDailySpecialDto, @CurrentUser() user: User) {
    return this.service.create(dto, user);
  }

  /** Modifie un plat du jour existant. */
  @Patch(':id')
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.VENDOR, Role.SUPER_ADMIN)
  update(@Param('id') id: string, @Body() dto: UpdateDailySpecialDto, @CurrentUser() user: User) {
    return this.service.update(id, dto, user);
  }

  /** Supprime un plat du jour. */
  @Delete(':id')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  remove(@Param('id') id: string, @CurrentUser() user: User) {
    return this.service.remove(id, user);
  }
}
