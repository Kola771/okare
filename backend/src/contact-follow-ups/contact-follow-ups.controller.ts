import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  UseGuards,
} from '@nestjs/common';
import { ContactFollowUpsService } from './contact-follow-ups.service';
import { CreateContactFollowUpDto } from './dto/create-contact-follow-up.dto';
import { AnswerFollowUpDto } from './dto/answer-follow-up.dto';
import { CreateOrderItemDto } from './dto/create-order-item.dto';
import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard';
import { RolesGuard } from '@/auth/guards/roles.guard';
import { Roles } from '@/auth/decorators/roles.decorator';
import { CurrentUser } from '@/auth/decorators/current-user.decorator';
import { Role, User } from '@/entities/user.entity';

/**
 * CRUD — /api/v1/contact-follow-ups
 *
 * GET contact/:contactId / GET :id / POST / PATCH :id/answer — suivi de contact
 */
@Controller('contact-follow-ups')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ContactFollowUpsController {
  constructor(private readonly service: ContactFollowUpsService) {}

  @Get('user/:userId')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  findByUser(@Param('userId') userId: string) {
    return this.service.findByUser(userId);
  }

  @Get('mine')
  @Roles(Role.CLIENT, Role.VENDOR, Role.ADMIN, Role.SUPER_ADMIN)
  findMine(@CurrentUser() user: User) {
    return this.service.findByUser(user.id);
  }

  @Get(':contactId')
  @Roles(Role.CLIENT, Role.ADMIN, Role.SUPER_ADMIN)
  findOne(@Param('contactId') contactId: string) {
    return this.service.findOne(contactId);
  }

  @Post()
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  create(@Body() dto: CreateContactFollowUpDto, @CurrentUser() user: User) {
    return this.service.create(dto, user.id);
  }

  @Patch(':contactId/answer')
  @Roles(Role.CLIENT, Role.VENDOR, Role.ADMIN, Role.SUPER_ADMIN)
  answer(@Param('contactId') contactId: string, @Body() dto: AnswerFollowUpDto) {
    return this.service.answer(contactId, dto);
  }

  @Get(':contactId/items')
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.SUPER_ADMIN)
  findOrderItems(@Param('contactId') contactId: string) {
    return this.service.findOrderItems(contactId);
  }

  @Post('items')
  @Roles(Role.CLIENT, Role.VENDOR, Role.ADMIN, Role.SUPER_ADMIN)
  createOrderItem(@Body() dto: CreateOrderItemDto) {
    return this.service.createOrderItem(dto);
  }
}
