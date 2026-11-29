import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SubscriptionLaunchesController } from './subscription-launches.controller';
import { SubscriptionLaunchesService } from './subscription-launches.service';
import { AuthModule } from '@/auth/auth.module';
import { SubscriptionLaunch } from '@/entities/subscription-launch.entity';

@Module({
  imports: [AuthModule, TypeOrmModule.forFeature([SubscriptionLaunch])],
  controllers: [SubscriptionLaunchesController],
  providers: [SubscriptionLaunchesService],
  exports: [SubscriptionLaunchesService],
})
export class SubscriptionLaunchesModule {}
