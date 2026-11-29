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
import { Roles } from '@/auth/decorators/roles.decorator';
import { Role } from '@/entities/user.entity';

/**
 * CRUD — /api/v1/pos-dish-stats
 *
 * GET :posId?from&to / GET :posId/:dishId?from&to / POST (upsert) — stats plats
 */
@Controller('pos-dish-stats')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PosDishStatsController {
  constructor(private readonly service: PosDishStatsService) {}

  @Get(':posId')
  @Roles(Role.VENDOR, Role.ADMIN, Role.SUPER_ADMIN)
  findByPos(
    @Param('posId') posId: string,
    @Query('from') from: string,
    @Query('to') to: string,
  ) {
    return this.service.findByPos(posId, from, to);
  }

  @Get(':posId/:dishId')
  @Roles(Role.VENDOR, Role.ADMIN, Role.SUPER_ADMIN)
  findByDish(
    @Param('posId') posId: string,
    @Param('dishId') dishId: string,
    @Query('from') from: string,
    @Query('to') to: string,
  ) {
    return this.service.findByDish(posId, dishId, from, to);
  }

  @Post()
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  upsert(@Body() dto: UpsertPosDishStatsDto) {
    return this.service.upsert(dto);
  }
}
