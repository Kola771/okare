import {
  Controller,
  Get,
  Post,
  Param,
  Query,
  Body,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';
import { PosStatsService, type StatsReport } from './pos-stats.service';
import { UpsertPosStatsDto } from './dto/upsert-pos-stats.dto';
import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard';
import { RolesGuard } from '@/auth/guards/roles.guard';
import { ScopeService } from '@/scope/scope.service';
import { CurrentUser } from '@/auth/decorators/current-user.decorator';
import { Roles } from '@/auth/decorators/roles.decorator';
import { Role, User } from '@/entities/user.entity';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { PointOfSale } from '@/entities/point-of-sale.entity';
import { Vendor } from '@/entities/vendor.entity';

/**
 * CRUD — /api/v1/pos-stats
 *
 * GET :posId/report?from&to&days  — rapport agrégé (StatsReport)
 * GET :posId?from&to              — lignes brutes
 * GET :posId/:date                — une ligne
 * POST                            — upsert
 */
@Controller('pos-stats')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PosStatsController {
  constructor(
    private readonly service: PosStatsService,
    private readonly scope: ScopeService,
    @InjectDataSource() private readonly ds: DataSource,
  ) {}

  @Get(':posId/report')
  @Roles(Role.VENDOR, Role.FIELD_AGENT, Role.ADMIN, Role.SUPER_ADMIN)
  async getReport(
    @Param('posId') posId: string,
    @Query('from') from: string | undefined,
    @Query('to') to: string | undefined,
    @Query('days') daysStr: string | undefined,
    @CurrentUser() user: User,
  ): Promise<StatsReport> {
    const days = daysStr ? parseInt(daysStr, 10) || 30 : 30;
    const today = new Date();
    today.setHours(today.getHours() + 1); // Africa/Porto-Novo ~ UTC+1
    const todayStr = today.toISOString().slice(0, 10);
    const computedTo = to || addDaysStr(todayStr, -1);
    const computedFrom = from || addDaysStr(todayStr, -days);

    let posIds: string[];
    if (posId === 'all') {
      const vendor = await this.ds.getRepository(Vendor).findOneBy({ userId: user.id });
      if (!vendor) throw new BadRequestException("Ton compte n'est relié à aucune fiche vendeur.");
      const points = await this.ds.getRepository(PointOfSale).find({
        where: { vendorId: vendor.id }, select: { id: true },
      });
      posIds = points.map((p) => p.id);
    } else {
      await this.scope.assertPos(user, posId, 'pos.stats.read');
      posIds = [posId];
    }
    if (!posIds.length) {
      return { from: computedFrom, to: computedTo, contacts: 0, previousContacts: 0, uniqueClients: 0, confirmedOrders: 0, views: 0, whatsapp: 0, calls: 0, qrScans: 0, responseRate: null, byDay: [], byDish: [], byPos: [] };
    }
    return this.service.getReport(posIds, computedFrom, computedTo);
  }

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

function addDaysStr(date: string, n: number): string {
  const d = new Date(date + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
