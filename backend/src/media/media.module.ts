import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MediaController } from './media.controller';
import { MediaService } from './media.service';
import { StorageService } from './storage.service';
import { AuthModule } from '@/auth/auth.module';
import { Media } from '@/entities/media.entity';

@Module({
  imports: [AuthModule, TypeOrmModule.forFeature([Media])],
  controllers: [MediaController],
  providers: [MediaService, StorageService],
  exports: [MediaService, StorageService],
})
export class MediaModule {}
