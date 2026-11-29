import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { StatsShareLinksController } from './stats-share-links.controller';
import { StatsShareLinksService } from './stats-share-links.service';
import { AuthModule } from '@/auth/auth.module';
import { StatsShareLink } from '@/entities/stats-share-link.entity';

@Module({
  imports: [AuthModule, TypeOrmModule.forFeature([StatsShareLink])],
  controllers: [StatsShareLinksController],
  providers: [StatsShareLinksService],
  exports: [StatsShareLinksService],
})
export class StatsShareLinksModule {}
