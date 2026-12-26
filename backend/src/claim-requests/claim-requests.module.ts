import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClaimRequestsController } from './claim-requests.controller';
import { ClaimRequestsService } from './claim-requests.service';
import { AuthModule } from '@/auth/auth.module';
import { ClaimRequest } from '@/entities/claim-request.entity';
import { User } from '@/entities/user.entity';
import { PointOfSale } from '@/entities/point-of-sale.entity';
import { Vendor } from '@/entities/vendor.entity';
import { AuditLog } from '@/entities/audit-log.entity';

@Module({
  imports: [AuthModule, TypeOrmModule.forFeature([ClaimRequest, User, PointOfSale, Vendor, AuditLog])],
  controllers: [ClaimRequestsController],
  providers: [ClaimRequestsService],
  exports: [ClaimRequestsService],
})
export class ClaimRequestsModule {}
