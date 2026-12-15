import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DailySpecialsController } from './daily-specials.controller';
import { DailySpecialsService } from './daily-specials.service';
import { AuthModule } from '@/auth/auth.module';
import { DailySpecial } from '@/entities/daily-special.entity';
import { Dish } from '@/entities/dish.entity';
import { AuditLog } from '@/entities/audit-log.entity';

@Module({
  imports: [AuthModule, TypeOrmModule.forFeature([DailySpecial, Dish, AuditLog])],
  controllers: [DailySpecialsController],
  providers: [DailySpecialsService],
  exports: [DailySpecialsService],
})
export class DailySpecialsModule {}
