import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  UseGuards,
} from '@nestjs/common';
import { StatsShareLinksService } from './stats-share-links.service';
import { CreateStatsShareLinkDto } from './dto/create-stats-share-link.dto';
import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard';
import { RolesGuard } from '@/auth/guards/roles.guard';
import { ScopeService } from '@/scope/scope.service';
import { Roles } from '@/auth/decorators/roles.decorator';
import { CurrentUser } from '@/auth/decorators/current-user.decorator';
import { Role, User } from '@/entities/user.entity';

/**
 * CRUD — /api/v1/stats-share-links
 *
 * GET pos/:posId / GET :token / POST / PATCH :token/revoke — liens partage stats
 */
@Controller('stats-share-links')
@UseGuards(JwtAuthGuard, RolesGuard)
export class StatsShareLinksController {
  constructor(
    private readonly service: StatsShareLinksService,
    private readonly scope: ScopeService,
  ) {}

  @Get('pos/:posId')
  @Roles(Role.VENDOR, Role.ADMIN, Role.SUPER_ADMIN)
  async findByPos(@Param('posId') posId: string, @CurrentUser() user: User) {
    await this.scope.assertPos(user, posId, 'stats.share');
    return this.service.findByPos(posId);
  }

  @Get(':token')
  findByToken(@Param('token') token: string) {
    return this.service.findByToken(token);
  }

  @Post()
  @Roles(Role.VENDOR, Role.ADMIN, Role.SUPER_ADMIN)
  async create(@Body() dto: CreateStatsShareLinkDto, @CurrentUser() user: User) {
    await this.scope.assertPos(user, dto.posId, 'stats.share');
    return this.service.create(dto, user.id);
  }

  @Patch(':token/revoke')
  @Roles(Role.VENDOR, Role.ADMIN, Role.SUPER_ADMIN)
  async revoke(@Param('token') token: string, @CurrentUser() user: User) {
    const link = await this.service.findByToken(token);
    await this.scope.assertPos(user, link.posId, 'stats.share');
    return this.service.revoke(token);
  }
}
