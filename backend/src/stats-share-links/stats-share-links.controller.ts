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
  constructor(private readonly service: StatsShareLinksService) {}

  @Get('pos/:posId')
  @Roles(Role.VENDOR, Role.ADMIN, Role.SUPER_ADMIN)
  findByPos(@Param('posId') posId: string) {
    return this.service.findByPos(posId);
  }

  @Get(':token')
  findByToken(@Param('token') token: string) {
    return this.service.findByToken(token);
  }

  @Post()
  @Roles(Role.VENDOR, Role.ADMIN, Role.SUPER_ADMIN)
  create(@Body() dto: CreateStatsShareLinkDto, @CurrentUser() user: User) {
    return this.service.create(dto, user.id);
  }

  @Patch(':token/revoke')
  @Roles(Role.VENDOR, Role.ADMIN, Role.SUPER_ADMIN)
  revoke(@Param('token') token: string) {
    return this.service.revoke(token);
  }
}
