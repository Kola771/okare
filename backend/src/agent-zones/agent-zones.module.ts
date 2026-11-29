import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AgentZonesController } from './agent-zones.controller';
import { AgentZonesService } from './agent-zones.service';
import { AuthModule } from '@/auth/auth.module';
import { AgentZone } from '@/entities/agent-zone.entity';

@Module({
  imports: [AuthModule, TypeOrmModule.forFeature([AgentZone])],
  controllers: [AgentZonesController],
  providers: [AgentZonesService],
  exports: [AgentZonesService],
})
export class AgentZonesModule {}
