import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SubscriptionsController } from './subscriptions.controller';
import { SubscriptionsService } from './subscriptions.service';
import { AuthModule } from '@/auth/auth.module';
import { Subscription } from '@/entities/subscription.entity';
import { SubscriptionZone } from '@/entities/subscription-zone.entity';
import { ZoneDaySlot } from '@/entities/zone-day-slot.entity';

@Module({
  imports: [
    AuthModule,
    TypeOrmModule.forFeature([Subscription, SubscriptionZone, ZoneDaySlot]),
  ],
  controllers: [SubscriptionsController],
  providers: [SubscriptionsService],
  exports: [SubscriptionsService],
})
export class SubscriptionsModule {}
