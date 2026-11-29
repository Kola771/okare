import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ContactEventsController } from './contact-events.controller';
import { ContactEventsService } from './contact-events.service';
import { AuthModule } from '@/auth/auth.module';
import { ContactEvent } from '@/entities/contact-event.entity';

@Module({
  imports: [AuthModule, TypeOrmModule.forFeature([ContactEvent])],
  controllers: [ContactEventsController],
  providers: [ContactEventsService],
  exports: [ContactEventsService],
})
export class ContactEventsModule {}
