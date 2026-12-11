import {
  Controller,
  Get,
  Param,
  UseGuards,
} from '@nestjs/common';
import { AuditLogsService, type AuditLogRow } from './audit-logs.service';
import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard';
import { RolesGuard } from '@/auth/guards/roles.guard';
import { Roles } from '@/auth/decorators/roles.decorator';
import { Role } from '@/entities/user.entity';

/**
 * CRUD — /api/v1/audit-logs
 *
 * GET / GET :id — consultation du journal d'audit
 */
@Controller('audit-logs')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN, Role.SUPER_ADMIN)
export class AuditLogsController {
  constructor(private readonly service: AuditLogsService) {}

  @Get()
  findAll(): Promise<AuditLogRow[]> {
    return this.service.findAll();
  }

  @Get('entity/:entityType/:entityId')
  findByEntity(
    @Param('entityType') entityType: string,
    @Param('entityId') entityId: string,
  ) {
    return this.service.findByEntity(entityType, entityId);
  }

  @Get('actor/:actorId')
  findByActor(@Param('actorId') actorId: string) {
    return this.service.findByActor(actorId);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }
}
