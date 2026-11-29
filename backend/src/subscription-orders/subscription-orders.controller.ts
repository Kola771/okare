import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  UseGuards,
} from '@nestjs/common';
import { SubscriptionOrdersService } from './subscription-orders.service';
import { CreateSubscriptionOrderDto } from './dto/create-subscription-order.dto';
import { UpdateSubscriptionOrderDto } from './dto/update-subscription-order.dto';
import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard';
import { RolesGuard } from '@/auth/guards/roles.guard';
import { Roles } from '@/auth/decorators/roles.decorator';
import { CurrentUser } from '@/auth/decorators/current-user.decorator';
import { Role, User } from '@/entities/user.entity';

/**
 * CRUD — /api/v1/subscription-orders
 *
 * GET / GET vendor/:vendorId / GET :id / POST / PATCH :id — commandes d'abonnement
 */
@Controller('subscription-orders')
@UseGuards(JwtAuthGuard, RolesGuard)
export class SubscriptionOrdersController {
  constructor(private readonly service: SubscriptionOrdersService) {}

  @Get()
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  findAll() {
    return this.service.findAll();
  }

  @Get('vendor/:vendorId')
  @Roles(Role.VENDOR, Role.ADMIN, Role.SUPER_ADMIN)
  findByVendor(@Param('vendorId') vendorId: string) {
    return this.service.findByVendor(vendorId);
  }

  @Get(':id')
  @Roles(Role.VENDOR, Role.ADMIN, Role.SUPER_ADMIN)
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  @Roles(Role.VENDOR, Role.ADMIN, Role.SUPER_ADMIN)
  create(@Body() dto: CreateSubscriptionOrderDto, @CurrentUser() user: User) {
    return this.service.create(dto, user.id);
  }

  @Patch(':id')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  update(@Param('id') id: string, @Body() dto: UpdateSubscriptionOrderDto) {
    return this.service.update(id, dto);
  }
}
