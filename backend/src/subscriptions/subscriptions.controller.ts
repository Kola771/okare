import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  UseGuards,
} from '@nestjs/common';
import { SubscriptionsService } from './subscriptions.service';
import { CreateSubscriptionDto } from './dto/create-subscription.dto';
import { UpdateSubscriptionDto } from './dto/update-subscription.dto';
import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard';
import { RolesGuard } from '@/auth/guards/roles.guard';
import { Roles } from '@/auth/decorators/roles.decorator';
import { CurrentUser } from '@/auth/decorators/current-user.decorator';
import { Role, User } from '@/entities/user.entity';

/**
 * CRUD — /api/v1/subscriptions
 *
 * GET / GET pos/:posId / GET :id / GET :id/zones / POST / PATCH :id — abonnements
 */
@Controller('subscriptions')
@UseGuards(JwtAuthGuard, RolesGuard)
export class SubscriptionsController {
  constructor(private readonly service: SubscriptionsService) {}

  @Get()
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  findAll() {
    return this.service.findAll();
  }

  @Get('pos/:posId')
  @Roles(Role.VENDOR, Role.ADMIN, Role.SUPER_ADMIN)
  findByPos(@Param('posId') posId: string) {
    return this.service.findByPos(posId);
  }

  @Get(':id')
  @Roles(Role.VENDOR, Role.ADMIN, Role.SUPER_ADMIN)
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Get(':id/zones')
  @Roles(Role.VENDOR, Role.ADMIN, Role.SUPER_ADMIN)
  findZones(@Param('id') id: string) {
    return this.service.findZones(id);
  }

  @Post()
  @Roles(Role.VENDOR, Role.ADMIN, Role.SUPER_ADMIN)
  create(@Body() dto: CreateSubscriptionDto, @CurrentUser() user: User) {
    return this.service.create(dto, user.id);
  }

  @Patch(':id')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  update(@Param('id') id: string, @Body() dto: UpdateSubscriptionDto) {
    return this.service.update(id, dto);
  }
}
