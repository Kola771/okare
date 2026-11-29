import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ResponseTestsController } from './response-tests.controller';
import { ResponseTestsService } from './response-tests.service';
import { AuthModule } from '@/auth/auth.module';
import { ResponseTest } from '@/entities/response-test.entity';

@Module({
  imports: [AuthModule, TypeOrmModule.forFeature([ResponseTest])],
  controllers: [ResponseTestsController],
  providers: [ResponseTestsService],
  exports: [ResponseTestsService],
})
export class ResponseTestsModule {}
