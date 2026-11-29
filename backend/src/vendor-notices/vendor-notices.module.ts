import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { VendorNoticesController } from './vendor-notices.controller';
import { VendorNoticesService } from './vendor-notices.service';
import { AuthModule } from '@/auth/auth.module';
import { VendorNotice } from '@/entities/vendor-notice.entity';

@Module({
  imports: [AuthModule, TypeOrmModule.forFeature([VendorNotice])],
  controllers: [VendorNoticesController],
  providers: [VendorNoticesService],
  exports: [VendorNoticesService],
})
export class VendorNoticesModule {}
