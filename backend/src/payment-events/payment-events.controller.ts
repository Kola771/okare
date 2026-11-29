import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  UseGuards,
} from '@nestjs/common';
import { PaymentEventsService } from './payment-events.service';
import { CreatePaymentEventDto } from './dto/create-payment-event.dto';
import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard';
import { RolesGuard } from '@/auth/guards/roles.guard';
import { Roles } from '@/auth/decorators/roles.decorator';
import { Role } from '@/entities/user.entity';

/**
 * CRUD — /api/v1/payment-events
 *
 * GET / GET payment/:paymentId / GET :id / POST — événements de paiement
 */
@Controller('payment-events')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN, Role.SUPER_ADMIN)
export class PaymentEventsController {
  constructor(private readonly service: PaymentEventsService) {}

  @Get()
  findAll() {
    return this.service.findAll();
  }

  @Get('payment/:paymentId')
  findByPayment(@Param('paymentId') paymentId: string) {
    return this.service.findByPayment(paymentId);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  create(@Body() dto: CreatePaymentEventDto) {
    return this.service.create(dto);
  }
}
