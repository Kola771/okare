import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  UseGuards,
} from '@nestjs/common';
import { ResponseTestsService } from './response-tests.service';
import { CreateResponseTestDto } from './dto/create-response-test.dto';
import { UpdateResponseTestDto } from './dto/update-response-test.dto';
import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard';
import { RolesGuard } from '@/auth/guards/roles.guard';
import { Roles } from '@/auth/decorators/roles.decorator';
import { CurrentUser } from '@/auth/decorators/current-user.decorator';
import { Role, User } from '@/entities/user.entity';

/**
 * CRUD — /api/v1/response-tests
 *
 * GET / GET :id / POST / PATCH :id / DELETE :id — tests de réactivité POS
 */
@Controller('response-tests')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ResponseTestsController {
  constructor(private readonly service: ResponseTestsService) {}

  @Get('pos/:posId')
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.SUPER_ADMIN)
  findByPos(@Param('posId') posId: string) {
    return this.service.findByPos(posId);
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.SUPER_ADMIN)
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.SUPER_ADMIN)
  create(@Body() dto: CreateResponseTestDto, @CurrentUser() user: User) {
    return this.service.create(dto, user.id);
  }

  @Patch(':id')
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.SUPER_ADMIN)
  update(@Param('id') id: string, @Body() dto: UpdateResponseTestDto) {
    return this.service.update(id, dto);
  }
}
