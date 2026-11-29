import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DailySpecialsController } from './daily-specials.controller';
import { DailySpecialsService } from './daily-specials.service';
import { AuthModule } from '@/auth/auth.module';
import { DailySpecial } from '@/entities/daily-special.entity';

@Module({
  imports: [AuthModule, TypeOrmModule.forFeature([DailySpecial])],
  controllers: [DailySpecialsController],
  providers: [DailySpecialsService],
  exports: [DailySpecialsService],
})
export class DailySpecialsModule {}
