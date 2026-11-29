import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PlatformStatsController } from './platform-stats.controller';
import { PlatformStatsService } from './platform-stats.service';
import { AuthModule } from '@/auth/auth.module';
import { PlatformDailyStats } from '@/entities/platform-daily-stats.entity';

@Module({
  imports: [AuthModule, TypeOrmModule.forFeature([PlatformDailyStats])],
  controllers: [PlatformStatsController],
  providers: [PlatformStatsService],
  exports: [PlatformStatsService],
})
export class PlatformStatsModule {}
