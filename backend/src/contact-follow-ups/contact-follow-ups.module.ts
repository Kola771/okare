import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ContactFollowUpsController } from './contact-follow-ups.controller';
import { ContactFollowUpsService } from './contact-follow-ups.service';
import { AuthModule } from '@/auth/auth.module';
import { ContactFollowUp } from '@/entities/contact-follow-up.entity';
import { ContactOrderItem } from '@/entities/contact-order-item.entity';

@Module({
  imports: [AuthModule, TypeOrmModule.forFeature([ContactFollowUp, ContactOrderItem])],
  controllers: [ContactFollowUpsController],
  providers: [ContactFollowUpsService],
  exports: [ContactFollowUpsService],
})
export class ContactFollowUpsModule {}
