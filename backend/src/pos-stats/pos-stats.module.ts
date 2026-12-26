import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PosStatsController } from './pos-stats.controller';
import { PosStatsService } from './pos-stats.service';
import { AuthModule } from '@/auth/auth.module';
import { PosDailyStats } from '@/entities/pos-daily-stats.entity';
import { PosDishDailyStats } from '@/entities/pos-dish-daily-stats.entity';
import { Dish } from '@/entities/dish.entity';
import { PointOfSale } from '@/entities/point-of-sale.entity';

@Module({
  imports: [AuthModule, TypeOrmModule.forFeature([PosDailyStats, PosDishDailyStats, Dish, PointOfSale])],
  controllers: [PosStatsController],
  providers: [PosStatsService],
  exports: [PosStatsService],
})
export class PosStatsModule {}
