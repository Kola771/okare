import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { VendorsController } from './vendors.controller';
import { VendorsService } from './vendors.service';
import { AuthModule } from '@/auth/auth.module';
import { Vendor } from '@/entities/vendor.entity';
import { User } from '@/entities/user.entity';

@Module({
  imports: [AuthModule, TypeOrmModule.forFeature([Vendor, User])],
  controllers: [VendorsController],
  providers: [VendorsService],
})
export class VendorsModule {}
