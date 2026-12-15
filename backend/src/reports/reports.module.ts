import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';
import { AuthModule } from '@/auth/auth.module';
import { Report } from '@/entities/report.entity';
import { PointOfSale } from '@/entities/point-of-sale.entity';
import { AuditLog } from '@/entities/audit-log.entity';

@Module({
  imports: [AuthModule, TypeOrmModule.forFeature([Report, PointOfSale, AuditLog])],
  controllers: [ReportsController],
  providers: [ReportsService],
  exports: [ReportsService],
})
export class ReportsModule {}
