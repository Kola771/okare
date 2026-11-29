import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClaimRequestsController } from './claim-requests.controller';
import { ClaimRequestsService } from './claim-requests.service';
import { AuthModule } from '@/auth/auth.module';
import { ClaimRequest } from '@/entities/claim-request.entity';

@Module({
  imports: [AuthModule, TypeOrmModule.forFeature([ClaimRequest])],
  controllers: [ClaimRequestsController],
  providers: [ClaimRequestsService],
  exports: [ClaimRequestsService],
})
export class ClaimRequestsModule {}
