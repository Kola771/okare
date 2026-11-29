import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PaymentEventsController } from './payment-events.controller';
import { PaymentEventsService } from './payment-events.service';
import { AuthModule } from '@/auth/auth.module';
import { PaymentEvent } from '@/entities/payment-event.entity';

@Module({
  imports: [AuthModule, TypeOrmModule.forFeature([PaymentEvent])],
  controllers: [PaymentEventsController],
  providers: [PaymentEventsService],
  exports: [PaymentEventsService],
})
export class PaymentEventsModule {}
