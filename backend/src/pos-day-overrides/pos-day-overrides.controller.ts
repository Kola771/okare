import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  UseGuards,
} from '@nestjs/common';
import { PosDayOverridesService } from './pos-day-overrides.service';
import { CreatePosDayOverrideDto } from './dto/create-pos-day-override.dto';
import { UpdatePosDayOverrideDto } from './dto/update-pos-day-override.dto';
import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard';
import { RolesGuard } from '@/auth/guards/roles.guard';
import { Roles } from '@/auth/decorators/roles.decorator';
import { CurrentUser } from '@/auth/decorators/current-user.decorator';
import { Role, User } from '@/entities/user.entity';

/**
 * CRUD — /api/v1/pos-day-overrides
 *
 * GET pos/:posId / GET :id / POST / PATCH :id / DELETE :id — exceptions horaires
 */
@Controller('pos-day-overrides')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PosDayOverridesController {
  constructor(private readonly service: PosDayOverridesService) {}

  @Get('pos/:posId')
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.VENDOR, Role.SUPER_ADMIN)
  findByPos(@Param('posId') posId: string) {
    return this.service.findByPos(posId);
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.VENDOR, Role.SUPER_ADMIN)
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.VENDOR, Role.SUPER_ADMIN)
  create(@Body() dto: CreatePosDayOverrideDto, @CurrentUser() user: User) {
    return this.service.create(dto, user.id);
  }

  @Patch(':id')
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.VENDOR, Role.SUPER_ADMIN)
  update(@Param('id') id: string, @Body() dto: UpdatePosDayOverrideDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }
}
