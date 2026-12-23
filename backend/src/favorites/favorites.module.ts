import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FavoritesController } from './favorites.controller';
import { FavoritesService } from './favorites.service';
import { AuthModule } from '@/auth/auth.module';
import { CatalogModule } from '@/catalog/catalog.module';
import { Favorite } from '@/entities/favorite.entity';

@Module({
  imports: [AuthModule, CatalogModule, TypeOrmModule.forFeature([Favorite])],
  controllers: [FavoritesController],
  providers: [FavoritesService],
  exports: [FavoritesService],
})
export class FavoritesModule {}
