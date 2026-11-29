import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PosStatsController } from './pos-stats.controller';
import { PosStatsService } from './pos-stats.service';
import { AuthModule } from '@/auth/auth.module';
import { PosDailyStats } from '@/entities/pos-daily-stats.entity';

@Module({
  imports: [AuthModule, TypeOrmModule.forFeature([PosDailyStats])],
  controllers: [PosStatsController],
  providers: [PosStatsService],
  exports: [PosStatsService],
})
export class PosStatsModule {}
