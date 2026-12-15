import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { VendorsController } from './vendors.controller';
import { VendorsService } from './vendors.service';
import { AuthModule } from '@/auth/auth.module';
import { Vendor } from '@/entities/vendor.entity';
import { User } from '@/entities/user.entity';
import { AuditLog } from '@/entities/audit-log.entity';
import { Neighborhood } from '@/entities/neighborhood.entity';
import { CatalogModule } from '@/catalog/catalog.module';
import { PointsOfSaleModule } from '@/points-of-sale/points-of-sale.module';

@Module({
  imports: [AuthModule, CatalogModule, PointsOfSaleModule, TypeOrmModule.forFeature([Vendor, User, AuditLog, Neighborhood])],
  controllers: [VendorsController],
  providers: [VendorsService],
})
export class VendorsModule {}
