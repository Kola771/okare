import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Body,
  UseGuards,
} from '@nestjs/common';
import { RolePermissionsService } from './role-permissions.service';
import { SetPermissionDto } from './dto/set-permission.dto';
import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard';
import { RolesGuard } from '@/auth/guards/roles.guard';
import { Roles } from '@/auth/decorators/roles.decorator';
import { CurrentUser } from '@/auth/decorators/current-user.decorator';
import { Role, User } from '@/entities/user.entity';

/**
 * CRUD — /api/v1/role-permissions
 *
 * GET / GET :role / POST / DELETE :role/:permission — droits par rôle
 */
@Controller('role-permissions')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.SUPER_ADMIN)
export class RolePermissionsController {
  constructor(private readonly service: RolePermissionsService) {}

  @Get()
  findAll() {
    return this.service.findAll();
  }

  @Get(':role')
  findByRole(@Param('role') role: Role) {
    return this.service.findByRole(role);
  }

  @Post()
  set(@Body() dto: SetPermissionDto, @CurrentUser() user: User) {
    return this.service.set(dto, user.id);
  }

  @Delete(':role/:permission')
  remove(
    @Param('role') role: Role,
    @Param('permission') permission: string,
  ) {
    return this.service.remove(role, permission);
  }
}
