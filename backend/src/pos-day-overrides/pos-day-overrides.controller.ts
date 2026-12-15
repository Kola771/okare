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
import { PosDayOverridesService } from './pos-day-overrides.service';
import { CreatePosDayOverrideDto } from './dto/create-pos-day-override.dto';
import { UpdatePosDayOverrideDto } from './dto/update-pos-day-override.dto';
import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard';
import { RolesGuard } from '@/auth/guards/roles.guard';
import { ScopeService } from '@/scope/scope.service';
import { Roles } from '@/auth/decorators/roles.decorator';
import { CurrentUser } from '@/auth/decorators/current-user.decorator';
import { Role, User } from '@/entities/user.entity';
import { DayStatusSource, PosDayOverride } from '@/entities/pos-day-override.entity';

/**
 * CRUD — /api/v1/pos-day-overrides
 *
 * GET pos/:posId / GET :id / POST / PATCH :id / DELETE :id — exceptions horaires
 */
@Controller('pos-day-overrides')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PosDayOverridesController {
  constructor(
    private readonly service: PosDayOverridesService,
    private readonly scope: ScopeService,
  ) {}

  private assertOverride(user: User, id: string) {
    return this.scope.assertPosOf(user, PosDayOverride, id, 'hours.manage', 'Exception introuvable.');
  }

  @Get('pos/:posId')
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.VENDOR, Role.SUPER_ADMIN)
  async findByPos(@Param('posId') posId: string, @CurrentUser() user: User) {
    await this.scope.assertPos(user, posId, 'hours.manage');
    return this.service.findByPos(posId);
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.VENDOR, Role.SUPER_ADMIN)
  async findOne(@Param('id') id: string, @CurrentUser() user: User) {
    await this.assertOverride(user, id);
    return this.service.findOne(id);
  }

  @Post()
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.VENDOR, Role.SUPER_ADMIN)
  async create(@Body() dto: CreatePosDayOverrideDto, @CurrentUser() user: User) {
    await this.scope.assertPos(user, dto.posId, 'hours.manage');
    // L'origine vient du compte, pas du formulaire.
    dto.source = user.role === Role.VENDOR ? DayStatusSource.VENDOR : DayStatusSource.TEAM;
    return this.service.create(dto, user.id);
  }

  @Patch(':id')
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.VENDOR, Role.SUPER_ADMIN)
  async update(@Param('id') id: string, @Body() dto: UpdatePosDayOverrideDto, @CurrentUser() user: User) {
    await this.assertOverride(user, id);
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.VENDOR, Role.SUPER_ADMIN)
  async remove(@Param('id') id: string, @CurrentUser() user: User) {
    await this.assertOverride(user, id);
    return this.service.remove(id);
  }
}
