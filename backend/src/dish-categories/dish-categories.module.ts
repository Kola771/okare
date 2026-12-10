import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DishCategoriesController } from './dish-categories.controller';
import { DishCategoriesService } from './dish-categories.service';
import { AuthModule } from '@/auth/auth.module';
import { DishCategory } from '@/entities/dish-category.entity';
import { AuditLog } from '@/entities/audit-log.entity';

@Module({
  imports: [AuthModule, TypeOrmModule.forFeature([DishCategory, AuditLog])],
  controllers: [DishCategoriesController],
  providers: [DishCategoriesService],
})
export class DishCategoriesModule {}
