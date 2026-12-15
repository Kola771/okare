import {
  Controller,
  Get,
  Post,
  Param,
  Query,
  Body,
  UseGuards,
} from '@nestjs/common';
import { PosDishStatsService } from './pos-dish-stats.service';
import { UpsertPosDishStatsDto } from './dto/upsert-pos-dish-stats.dto';
import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard';
import { RolesGuard } from '@/auth/guards/roles.guard';
import { ScopeService } from '@/scope/scope.service';
import { CurrentUser } from '@/auth/decorators/current-user.decorator';
import { Roles } from '@/auth/decorators/roles.decorator';
import { Role, User } from '@/entities/user.entity';

/**
 * CRUD — /api/v1/pos-dish-stats
 *
 * GET :posId?from&to / GET :posId/:dishId?from&to / POST (upsert) — stats plats
 */
@Controller('pos-dish-stats')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PosDishStatsController {
  constructor(
    private readonly service: PosDishStatsService,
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

  @Get(':posId/:dishId')
  @Roles(Role.VENDOR, Role.ADMIN, Role.SUPER_ADMIN)
  async findByDish(
    @Param('posId') posId: string,
    @Param('dishId') dishId: string,
    @Query('from') from: string,
    @Query('to') to: string,
    @CurrentUser() user: User,
  ) {
    await this.scope.assertPos(user, posId, 'pos.stats.read');
    return this.service.findByDish(posId, dishId, from, to);
  }

  @Post()
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  upsert(@Body() dto: UpsertPosDishStatsDto) {
    return this.service.upsert(dto);
  }
}
