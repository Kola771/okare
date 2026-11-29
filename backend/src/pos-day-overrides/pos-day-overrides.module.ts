import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PosDayOverridesController } from './pos-day-overrides.controller';
import { PosDayOverridesService } from './pos-day-overrides.service';
import { AuthModule } from '@/auth/auth.module';
import { PosDayOverride } from '@/entities/pos-day-override.entity';

@Module({
  imports: [AuthModule, TypeOrmModule.forFeature([PosDayOverride])],
  controllers: [PosDayOverridesController],
  providers: [PosDayOverridesService],
  exports: [PosDayOverridesService],
})
export class PosDayOverridesModule {}
