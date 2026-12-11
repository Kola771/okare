import { Controller, Get, Param, Query } from '@nestjs/common';
import { CatalogService } from './catalog.service';
import { FeedQueryDto } from './dto/feed-query.dto';
import { ViewerQueryDto } from './dto/viewer-query.dto';
import type { DishPage, FeedPage, PosPage } from './catalog.types';

/**
 * Catalogue public (client et visiteur, sans connexion) — /api/v1/catalog
 *
 * GET /feed        → fil de l'accueil client : FeedPage { items, total, nextCursor }
 * GET /pos/:slug   → fiche d'un point de vente : PosPage { pos, menu, recentReviews }
 * GET /pos/:slug/dish/:dishSlug → fiche d'un plat : DishPage { dish, pos, others, pricesCheckedAt, rating }
 *
 * Pas de cache HTTP : les réponses dépendent de l'heure (ouvert / fermé, plats du jour, moment du repas).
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

  /**
   * Fiche publique d'un point de vente, cherché par son slug (identifiant public, pas l'UUID).
   * `lat` / `lng` (facultatifs) : position du client, pour la distance affichée.
   * 404 si le point n'existe pas, est supprimé ou n'est pas publié.
   * Ex. : GET /catalog/pos/chez-tantie-awa?lat=6.36&lng=2.42
   */
  @Get('pos/:slug')
  getPos(@Param('slug') slug: string, @Query() viewer: ViewerQueryDto): Promise<PosPage> {
    return this.catalogService.getPos(slug, viewer);
  }

  /**
   * Fiche publique d'un plat : le plat, un résumé du point, les autres plats du point et la note du plat.
   * 404 si le point n'est pas publié, ou si le plat n'est pas publié ou a été supprimé.
   * Ex. : GET /catalog/pos/chez-tantie-awa/dish/riz-sauce-arachide?lat=6.36&lng=2.42
   */
  @Get('pos/:slug/dish/:dishSlug')
  getDish(
    @Param('slug') slug: string,
    @Param('dishSlug') dishSlug: string,
    @Query() viewer: ViewerQueryDto,
  ): Promise<DishPage> {
    return this.catalogService.getDish(slug, dishSlug, viewer);
  }
}
