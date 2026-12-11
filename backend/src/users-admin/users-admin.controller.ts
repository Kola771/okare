import { Controller, Get, Post, Patch, Delete, Param, Body, Query, UseGuards } from '@nestjs/common';
import { UsersAdminService } from './users-admin.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { SetBlockedDto } from './dto/set-blocked.dto';
import { SetRoleDto } from './dto/set-role.dto';
import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard';
import { RolesGuard } from '@/auth/guards/roles.guard';
import { Roles } from '@/auth/decorators/roles.decorator';
import { CurrentUser } from '@/auth/decorators/current-user.decorator';
import { Role, User } from '@/entities/user.entity';

/**
 * Administration des utilisateurs — /api/v1/admin/users
 *
 * GET    /           → liste enrichie (phone masqué, scope, login, totp)
 * POST   /           → créer un compte (sans mot de passe)
 * PATCH  /:id        → modifier fullName, phone, email, role
 * DELETE /:id        → soft-delete
 * PATCH  /:id/block  → bloquer / débloquer
 * PATCH  /:id/role   → changer le rôle (SUPER_ADMIN only)
 */
@Controller('admin/users')
@UseGuards(JwtAuthGuard, RolesGuard)
export class UsersAdminController {
  constructor(private readonly service: UsersAdminService) {}

  @Get()
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  findAll(@CurrentUser() caller: User, @Query('q') q?: string) {
    return this.service.findAll(caller, q);
  }

  @Post()
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  create(@Body() dto: CreateUserDto, @CurrentUser() caller: User) {
    return this.service.create(dto, caller);
  }

  @Patch(':id')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  update(@Param('id') id: string, @Body() dto: UpdateUserDto, @CurrentUser() caller: User) {
    return this.service.update(id, dto, caller);
  }

  @Delete(':id')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  remove(@Param('id') id: string, @CurrentUser() caller: User) {
    return this.service.remove(id, caller);
  }

  @Patch(':id/restore')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  restore(@Param('id') id: string, @CurrentUser() caller: User) {
    return this.service.restore(id, caller);
  }

  @Patch(':id/block')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  setBlocked(@Param('id') id: string, @Body() dto: SetBlockedDto, @CurrentUser() caller: User) {
    return this.service.setBlocked(id, dto.blocked, dto.reason, caller);
  }

  @Patch(':id/role')
  @Roles(Role.SUPER_ADMIN)
  setRole(@Param('id') id: string, @Body() dto: SetRoleDto, @CurrentUser() caller: User) {
    return this.service.setRole(id, dto.role, caller);
  }
}
