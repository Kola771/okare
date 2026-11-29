import {
  Controller,
  Get,
  Patch,
  Param,
  UseGuards,
} from '@nestjs/common';
import { SessionsService } from './sessions.service';
import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard';
import { RolesGuard } from '@/auth/guards/roles.guard';
import { Roles } from '@/auth/decorators/roles.decorator';
import { CurrentUser } from '@/auth/decorators/current-user.decorator';
import { Role, User } from '@/entities/user.entity';

/**
 * CRUD — /api/v1/sessions
 *
 * GET / GET user/:userId / PATCH :id/revoke / PATCH revoke-all — sessions
 */
@Controller('sessions')
@UseGuards(JwtAuthGuard, RolesGuard)
export class SessionsController {
  constructor(private readonly service: SessionsService) {}

  @Get()
  @Roles(Role.CLIENT, Role.VENDOR, Role.ADMIN, Role.SUPER_ADMIN)
  findMine(@CurrentUser() user: User) {
    return this.service.findByUser(user.id);
  }

  @Get('user/:userId')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  findByUser(@Param('userId') userId: string) {
    return this.service.findByUser(userId);
  }

  @Patch(':id/revoke')
  @Roles(Role.CLIENT, Role.VENDOR, Role.ADMIN, Role.SUPER_ADMIN)
  revoke(@Param('id') id: string) {
    return this.service.revoke(id);
  }

  @Patch('revoke-all')
  @Roles(Role.CLIENT, Role.VENDOR, Role.ADMIN, Role.SUPER_ADMIN)
  revokeAll(@CurrentUser() user: User) {
    return this.service.revokeAllForUser(user.id);
  }
}
