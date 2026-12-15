import {
  Controller,
  Get,
  Post,
  Param,
  Query,
  Body,
  UseGuards,
} from '@nestjs/common';
import { PosStatsService } from './pos-stats.service';
import { UpsertPosStatsDto } from './dto/upsert-pos-stats.dto';
import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard';
import { RolesGuard } from '@/auth/guards/roles.guard';
import { ScopeService } from '@/scope/scope.service';
import { CurrentUser } from '@/auth/decorators/current-user.decorator';
import { Roles } from '@/auth/decorators/roles.decorator';
import { Role, User } from '@/entities/user.entity';

/**
 * CRUD — /api/v1/pos-stats
 *
 * GET :posId?from&to / GET :posId/:date / POST (upsert) — stats POS
 */
@Controller('pos-stats')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PosStatsController {
  constructor(
    private readonly service: PosStatsService,
    private readonly scope: ScopeService,
  ) {}

  @Get(':posId')
  @Roles(Role.VENDOR, Role.ADMIN, Role.SUPER_ADMIN)
  async findByPos(
    @Param('posId') posId: string,
    @Query('from') from: string,
    @Query('to') to: string,
    @CurrentUser() user: User,
  ) {
    await this.scope.assertPos(user, posId, 'pos.stats.read');
    return this.service.findByPos(posId, from, to);
  }

  @Get(':posId/:date')
  @Roles(Role.VENDOR, Role.ADMIN, Role.SUPER_ADMIN)
  async findOne(@Param('posId') posId: string, @Param('date') date: string, @CurrentUser() user: User) {
    await this.scope.assertPos(user, posId, 'pos.stats.read');
    return this.service.findOne(posId, date);
  }

  @Post()
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  upsert(@Body() dto: UpsertPosStatsDto) {
    return this.service.upsert(dto);
  }
}
