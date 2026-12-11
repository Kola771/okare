import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GeographyAdminController } from './geography-admin.controller';
import { GeographyAdminService } from './geography-admin.service';
import { AuthModule } from '@/auth/auth.module';
import { Country } from '@/entities/country.entity';
import { City } from '@/entities/city.entity';
import { Zone } from '@/entities/zone.entity';
import { Neighborhood } from '@/entities/neighborhood.entity';
import { PointOfSale } from '@/entities/point-of-sale.entity';

@Module({
  imports: [AuthModule, TypeOrmModule.forFeature([Country, City, Zone, Neighborhood, PointOfSale])],
  controllers: [GeographyAdminController],
  providers: [GeographyAdminService],
})
export class GeographyAdminModule {}
