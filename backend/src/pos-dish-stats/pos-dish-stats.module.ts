import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PosDishStatsController } from './pos-dish-stats.controller';
import { PosDishStatsService } from './pos-dish-stats.service';
import { AuthModule } from '@/auth/auth.module';
import { PosDishDailyStats } from '@/entities/pos-dish-daily-stats.entity';

@Module({
  imports: [AuthModule, TypeOrmModule.forFeature([PosDishDailyStats])],
  controllers: [PosDishStatsController],
  providers: [PosDishStatsService],
  exports: [PosDishStatsService],
})
export class PosDishStatsModule {}
