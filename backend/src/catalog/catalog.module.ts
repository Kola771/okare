import { Module } from '@nestjs/common';
import { CatalogController } from './catalog.controller';
import { CatalogService } from './catalog.service';

/**
 * Module Catalogue — routes publiques du client (fil, et plus tard : fiche point, plat, carte, recherche, QR).
 * Le service lit plusieurs tables via le DataSource (requêtes composées, pas de CRUD).
 */
@Module({
  controllers: [CatalogController],
  providers: [CatalogService],
  exports: [CatalogService],
})
export class CatalogModule {}
