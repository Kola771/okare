import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Body,
  UseGuards,
} from '@nestjs/common';
import { AgentZonesService } from './agent-zones.service';
import { CreateAgentZoneDto } from './dto/create-agent-zone.dto';
import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard';
import { RolesGuard } from '@/auth/guards/roles.guard';
import { Roles } from '@/auth/decorators/roles.decorator';
import { CurrentUser } from '@/auth/decorators/current-user.decorator';
import { Role, User } from '@/entities/user.entity';

/**
 * CRUD — /api/v1/agent-zones
 *
 * GET user/:userId / POST / DELETE :userId/:zoneId — gestion des affectations agent–zone
 */
@Controller('agent-zones')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AgentZonesController {
  constructor(private readonly service: AgentZonesService) {}

  @Get()
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  findAll() {
    return this.service.findAll();
  }

  @Get('agent/:userId')
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.SUPER_ADMIN)
  findByAgent(@Param('userId') userId: string) {
    return this.service.findByAgent(userId);
  }

  @Get('zone/:zoneId')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  findByZone(@Param('zoneId') zoneId: string) {
    return this.service.findByZone(zoneId);
  }

  @Post()
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  create(@Body() dto: CreateAgentZoneDto, @CurrentUser() user: User) {
    return this.service.create(dto, user.id);
  }

  @Delete(':userId/:zoneId')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  remove(
    @Param('userId') userId: string,
    @Param('zoneId') zoneId: string,
  ) {
    return this.service.remove(userId, zoneId);
  }
}
