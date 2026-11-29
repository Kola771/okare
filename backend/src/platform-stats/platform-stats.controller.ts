import {
  Controller,
  Get,
  Post,
  Param,
  Query,
  Body,
  UseGuards,
} from '@nestjs/common';
import { PlatformStatsService } from './platform-stats.service';
import { UpsertPlatformStatsDto } from './dto/upsert-platform-stats.dto';
import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard';
import { RolesGuard } from '@/auth/guards/roles.guard';
import { Roles } from '@/auth/decorators/roles.decorator';
import { Role } from '@/entities/user.entity';

/**
 * CRUD — /api/v1/platform-stats
 *
 * GET ?from&to / GET :date / POST (upsert) — stats plateforme
 */
@Controller('platform-stats')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN, Role.SUPER_ADMIN)
export class PlatformStatsController {
  constructor(private readonly service: PlatformStatsService) {}

  @Get()
  findRange(@Query('from') from: string, @Query('to') to: string) {
    return this.service.findRange(from, to);
  }

  @Get(':date')
  findOne(@Param('date') date: string) {
    return this.service.findOne(date);
  }

  @Post()
  upsert(@Body() dto: UpsertPlatformStatsDto) {
    return this.service.upsert(dto);
  }
}
