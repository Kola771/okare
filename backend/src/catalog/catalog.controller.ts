import { BadRequestException, Controller, Get, Headers, Param, Query } from '@nestjs/common';
import { CatalogService } from './catalog.service';
import { FeedQueryDto } from './dto/feed-query.dto';
import { ViewerQueryDto } from './dto/viewer-query.dto';
import type { DishPage, FeedPage, MapMarker, PosPage } from './catalog.types';

/**
 * Catalogue public (client et visiteur, sans connexion) — /api/v1/catalog
 *
 * GET /feed        → fil de l'accueil client : FeedPage { items, total, nextCursor }
 * GET /map        → marqueurs de la carte : MapMarker[] (200 au plus)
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
   * Carte : mêmes filtres et même ordre que le fil, renvoyés en marqueurs (200 au plus, sans pagination :
   * `limit` et `cursor` sont ignorés). `bbox` = "ouest,sud,est,nord" limite aux points visibles sur la carte.
   * Ex. : GET /catalog/map?zoneId=…&bbox=2.38,6.34,2.46,6.39&openNow=true
   */
  @Get('map')
  getMap(@Query() query: FeedQueryDto): Promise<MapMarker[]> {
    return this.catalogService.getMap(query);
  }

  /** Zones actives avec centre calculé et quartiers (sélecteur de zone client). */
  @Get('zones')
  getZones() {
    return this.catalogService.getZones();
  }

  /** Zone la plus proche d'une position (géolocalisation du client). */
  @Get('locate')
  locate(@Query() query: ViewerQueryDto) {
    if (query.lat == null || query.lng == null) {
      throw new BadRequestException('lat et lng sont obligatoires pour la localisation.');
    }
    return this.catalogService.locateZone(query.lat, query.lng);
  }

  /**
   * Fiche publique d'un point de vente, cherché par son slug (identifiant public, pas l'UUID).
   * `lat` / `lng` (facultatifs) : position du client, pour la distance affichée.
   * 404 si le point n'existe pas, est supprimé ou n'est pas publié.
   * Ex. : GET /catalog/pos/chez-tantie-awa?lat=6.36&lng=2.42
   */
  /** QR code (12.6) : résout un code QR en slug de POS, incrémente les scans. Public. */
  @Get('qr/:code')
  resolveQr(
    @Param('code') code: string,
    @Headers('x-okare-device') deviceId?: string,
  ): Promise<{ slug: string | null; unavailable: boolean }> {
    return this.catalogService.resolveQr(code, deviceId ?? null);
  }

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
