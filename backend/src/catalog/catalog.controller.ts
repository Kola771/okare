import { Controller, Get, Query } from '@nestjs/common';
import { CatalogService } from './catalog.service';
import { FeedQueryDto } from './dto/feed-query.dto';
import type { FeedPage } from './catalog.types';

/**
 * Catalogue public (client et visiteur, sans connexion) — /api/v1/catalog
 *
 * GET /feed → fil de l'accueil client : FeedPage { items, total, nextCursor }
 *
 * Pas de cache HTTP : le fil dépend de l'heure (ouvert / fermé, plats du jour, moment du repas).
 */
@Controller('catalog')
export class CatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  /**
   * Fil de l'accueil : un plat par point de vente, trié par visibilité puis pertinence.
   * Ex. : GET /catalog/feed?zoneId=…&lat=6.36&lng=2.42&budgetMax=1500&moment=LUNCH&limit=12
   */
  @Get('feed')
  getFeed(@Query() query: FeedQueryDto): Promise<FeedPage> {
    return this.catalogService.getFeed(query);
  }
}
