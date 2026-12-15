import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  UseGuards,
} from '@nestjs/common';
import { ContactEventsService } from './contact-events.service';
import { CreateContactEventDto } from './dto/create-contact-event.dto';
import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard';
import { RolesGuard } from '@/auth/guards/roles.guard';
import { ScopeService } from '@/scope/scope.service';
import { Roles } from '@/auth/decorators/roles.decorator';
import { CurrentUser } from '@/auth/decorators/current-user.decorator';
import { Role, User } from '@/entities/user.entity';
import { ContactEvent } from '@/entities/contact-event.entity';

/**
 * CRUD — /api/v1/contact-events
 *
 * GET / GET pos/:posId / GET :id / POST — prises de contact
 */
@Controller('contact-events')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ContactEventsController {
  constructor(
    private readonly service: ContactEventsService,
    private readonly scope: ScopeService,
  ) {}

  @Get('pos/:posId')
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.VENDOR, Role.SUPER_ADMIN)
  async findByPos(@Param('posId') posId: string, @CurrentUser() user: User) {
    await this.scope.assertPos(user, posId, 'pos.stats.read');
    return this.service.findByPos(posId);
  }

  @Get('user/:userId')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  findByUser(@Param('userId') userId: string) {
    return this.service.findByUser(userId);
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.SUPER_ADMIN)
  async findOne(@Param('id') id: string, @CurrentUser() user: User) {
    await this.scope.assertPosOf(user, ContactEvent, id, 'pos.stats.read', 'Contact introuvable.');
    return this.service.findOne(id);
  }

  @Post()
  @Roles(Role.CLIENT, Role.VENDOR, Role.ADMIN, Role.SUPER_ADMIN)
  create(@Body() dto: CreateContactEventDto, @CurrentUser() user: User) {
    return this.service.create(dto, user.id);
  }
}
