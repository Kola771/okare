import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersAdminController } from './users-admin.controller';
import { UsersAdminService } from './users-admin.service';
import { AuthModule } from '@/auth/auth.module';
import { User } from '@/entities/user.entity';
import { AuditLog } from '@/entities/audit-log.entity';
import { AgentZone } from '@/entities/agent-zone.entity';
import { Vendor } from '@/entities/vendor.entity';
import { PointOfSale } from '@/entities/point-of-sale.entity';
import { Zone } from '@/entities/zone.entity';

@Module({
  imports: [AuthModule, TypeOrmModule.forFeature([User, AuditLog, AgentZone, Vendor, PointOfSale, Zone])],
  controllers: [UsersAdminController],
  providers: [UsersAdminService],
})
export class UsersAdminModule {}
