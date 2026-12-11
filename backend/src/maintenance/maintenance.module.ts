import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MediaModule } from '@/media/media.module';
import { PointOfSale } from '@/entities/point-of-sale.entity';
import { PosPurgeService } from './pos-purge.service';
import { UserPurgeService } from './user-purge.service';

/** Tâches de maintenance planifiées (ScheduleModule activé dans AppModule). */
@Module({
  imports: [MediaModule, TypeOrmModule.forFeature([PointOfSale])],
  providers: [PosPurgeService, UserPurgeService],
  exports: [PosPurgeService, UserPurgeService],
})
export class MaintenanceModule {}
