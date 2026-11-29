import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SubscriptionOrdersController } from './subscription-orders.controller';
import { SubscriptionOrdersService } from './subscription-orders.service';
import { AuthModule } from '@/auth/auth.module';
import { SubscriptionOrder } from '@/entities/subscription-order.entity';

@Module({
  imports: [AuthModule, TypeOrmModule.forFeature([SubscriptionOrder])],
  controllers: [SubscriptionOrdersController],
  providers: [SubscriptionOrdersService],
  exports: [SubscriptionOrdersService],
})
export class SubscriptionOrdersModule {}
