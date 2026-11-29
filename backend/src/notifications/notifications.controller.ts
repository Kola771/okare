import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  UseGuards,
} from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { CreateNotificationDto } from './dto/create-notification.dto';
import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard';
import { RolesGuard } from '@/auth/guards/roles.guard';
import { Roles } from '@/auth/decorators/roles.decorator';
import { CurrentUser } from '@/auth/decorators/current-user.decorator';
import { Role, User } from '@/entities/user.entity';

/**
 * CRUD — /api/v1/notifications
 *
 * GET / GET unread-count / GET :id / POST / PATCH :id/read / PATCH read-all — notifications
 */
@Controller('notifications')
@UseGuards(JwtAuthGuard, RolesGuard)
export class NotificationsController {
  constructor(private readonly service: NotificationsService) {}

  @Get()
  @Roles(Role.CLIENT, Role.VENDOR, Role.ADMIN, Role.SUPER_ADMIN)
  findMine(@CurrentUser() user: User) {
    return this.service.findByUser(user.id);
  }

  @Get('unread-count')
  @Roles(Role.CLIENT, Role.VENDOR, Role.ADMIN, Role.SUPER_ADMIN)
  countUnread(@CurrentUser() user: User) {
    return this.service.countUnread(user.id);
  }

  @Get(':id')
  @Roles(Role.CLIENT, Role.VENDOR, Role.ADMIN, Role.SUPER_ADMIN)
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  create(@Body() dto: CreateNotificationDto) {
    return this.service.create(dto);
  }

  @Patch(':id/read')
  @Roles(Role.CLIENT, Role.VENDOR, Role.ADMIN, Role.SUPER_ADMIN)
  markRead(@Param('id') id: string) {
    return this.service.markRead(id);
  }

  @Patch('read-all')
  @Roles(Role.CLIENT, Role.VENDOR, Role.ADMIN, Role.SUPER_ADMIN)
  markAllRead(@CurrentUser() user: User) {
    return this.service.markAllRead(user.id);
  }
}
