import { Injectable, Logger, InternalServerErrorException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { Country } from '@/entities/country.entity';
import { City } from '@/entities/city.entity';
import { Zone } from '@/entities/zone.entity';
import { Neighborhood } from '@/entities/neighborhood.entity';
import { PointOfSale } from '@/entities/point-of-sale.entity';

export interface GeoCountryRow { id: string; code: string; name: string; currency: string; timezone: string; active: boolean }
export interface GeoCityRow { id: string; countryId: string; name: string; active: boolean; zones: number; neighborhoods: number; points: number }
export interface GeoZoneRow { id: string; name: string; cityId: string }
export interface GeoNeighborhoodRow { id: string; name: string; aliases: string[]; zoneId: string; zoneName: string; cityId: string; points: number }
export interface Geography { countries: GeoCountryRow[]; cities: GeoCityRow[]; zones: GeoZoneRow[]; neighborhoods: GeoNeighborhoodRow[] }

@Injectable()
export class GeographyAdminService {
  private readonly logger = new Logger(GeographyAdminService.name);

  constructor(
    @InjectRepository(Country) private readonly countryRepo: Repository<Country>,
    @InjectRepository(City) private readonly cityRepo: Repository<City>,
    @InjectRepository(Zone) private readonly zoneRepo: Repository<Zone>,
    @InjectRepository(Neighborhood) private readonly nbRepo: Repository<Neighborhood>,
    @InjectRepository(PointOfSale) private readonly posRepo: Repository<PointOfSale>,
  ) {}

  async getGeography(): Promise<Geography> {
    try {
      const [countries, cities, zones, neighborhoods] = await Promise.all([
        this.countryRepo.find({ order: { name: 'ASC' } }),
        this.cityRepo.find({ order: { name: 'ASC' } }),
        this.zoneRepo.find({ order: { name: 'ASC' } }),
        this.nbRepo.find({ order: { name: 'ASC' } }),
      ]);

      const zoneMap = new Map(zones.map((z) => [z.id, z]));

      const cityZoneIds = new Map<string, string[]>();
      for (const z of zones) {
        const arr = cityZoneIds.get(z.cityId) ?? [];
        arr.push(z.id);
        cityZoneIds.set(z.cityId, arr);
      }

      const nbCountByZone = new Map<string, number>();
      for (const n of neighborhoods) {
        nbCountByZone.set(n.zoneId, (nbCountByZone.get(n.zoneId) ?? 0) + 1);
      }

      const posCountByZone = new Map<string, number>();
      const posCountByNb = new Map<string, number>();
      const allPos = await this.posRepo.find({ where: { deletedAt: IsNull() }, select: { id: true, zoneId: true, neighborhoodId: true } });
      for (const p of allPos) {
        if (p.zoneId) posCountByZone.set(p.zoneId, (posCountByZone.get(p.zoneId) ?? 0) + 1);
        if (p.neighborhoodId) posCountByNb.set(p.neighborhoodId, (posCountByNb.get(p.neighborhoodId) ?? 0) + 1);
      }

      return {
        countries: countries.map((c) => ({
          id: c.id, code: c.code, name: c.name, currency: c.currency, timezone: c.timezone, active: c.isActive,
        })),
        cities: cities.map((c) => {
          const zIds = cityZoneIds.get(c.id) ?? [];
          return {
            id: c.id, countryId: c.countryId, name: c.name, active: c.isActive,
            zones: zIds.length,
            neighborhoods: zIds.reduce((s, zid) => s + (nbCountByZone.get(zid) ?? 0), 0),
            points: zIds.reduce((s, zid) => s + (posCountByZone.get(zid) ?? 0), 0),
          };
        }),
        zones: zones.map((z) => ({ id: z.id, name: z.name, cityId: z.cityId })),
        neighborhoods: neighborhoods.map((n) => ({
          id: n.id, name: n.name, aliases: n.aliases, zoneId: n.zoneId,
          zoneName: zoneMap.get(n.zoneId)?.name ?? '—',
          cityId: zoneMap.get(n.zoneId)?.cityId ?? '',
          points: posCountByNb.get(n.id) ?? 0,
        })),
      };
    } catch (error) {
      this.logger.error('Erreur getGeography', error);
      throw new InternalServerErrorException('Impossible de récupérer la géographie.');
    }
  }
}
