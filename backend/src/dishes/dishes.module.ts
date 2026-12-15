import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DishesController } from './dishes.controller';
import { DishesService } from './dishes.service';
import { AuthModule } from '@/auth/auth.module';
import { Dish } from '@/entities/dish.entity';
import { PointOfSale } from '@/entities/point-of-sale.entity';
import { AuditLog } from '@/entities/audit-log.entity';

@Module({
  imports: [AuthModule, TypeOrmModule.forFeature([Dish, PointOfSale, AuditLog])],
  controllers: [DishesController],
  providers: [DishesService],
  exports: [DishesService],
})
export class DishesModule {}
