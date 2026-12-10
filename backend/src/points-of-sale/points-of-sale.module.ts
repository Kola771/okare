import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PointsOfSaleController } from './points-of-sale.controller';
import { PointsOfSaleService } from './points-of-sale.service';
import { AuthModule } from '@/auth/auth.module';
import { PointOfSale } from '@/entities/point-of-sale.entity';
import { AuditLog } from '@/entities/audit-log.entity';

@Module({
  imports: [AuthModule, TypeOrmModule.forFeature([PointOfSale, AuditLog])],
  controllers: [PointsOfSaleController],
  providers: [PointsOfSaleService],
  exports: [PointsOfSaleService],
})
export class PointsOfSaleModule {}
