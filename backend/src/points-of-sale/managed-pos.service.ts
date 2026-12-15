import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { Between, DataSource, In } from 'typeorm';
import { ContactEvent, ContactSource } from '@/entities/contact-event.entity';
import { DailySpecial } from '@/entities/daily-special.entity';
import { Dish } from '@/entities/dish.entity';
import { PointOfSale } from '@/entities/point-of-sale.entity';
import { PosDailyStats } from '@/entities/pos-daily-stats.entity';
import { PosDayOverride } from '@/entities/pos-day-override.entity';
import { PublicHoliday } from '@/entities/public-holiday.entity';
import { Review, ReviewStatus } from '@/entities/review.entity';
import type { OpeningHours, TimeRange } from '@/catalog/rules/business-rules';
import { getOpenStatus, type OpenStatus } from '@/catalog/rules/open-status';
import { addDays, businessDate, localToInstant } from '@/catalog/rules/time';

/** Vue de gestion d'un point (même forme que `ManagedPos` dans frontend/src/lib/api/seller-dto.ts). */
export interface ManagedPos {
  id: string; slug: string; name: string; type: string; status: string;
  zoneId: string; zoneName: string; zoneCategory: string; neighborhoodId: string | null; isMainPos: boolean;
  openStatus: OpenStatus; openingHours: OpeningHours; holidayPolicy: string;
  todayOverride: { isClosed: boolean; ranges: TimeRange[] | null } | null;
  special: { dishId: string; name: string; priceXof: number } | null;
  delivers: boolean; qrCode: string; pricesCheckedAt: Date | null; hoursConfirmedAt: Date | null;
  contacts7d: number; contacts30: number; contactsToday: number; contactsYesterday: number;
  qrScans7d: number; qrOrders7d: number; dishCount: number;
  rating: { avg: number; count: number } | null; responseRate: number | null; version: number;
}

const day = (d: string | Date): string => (typeof d === 'string' ? d.slice(0, 10) : d.toISOString().slice(0, 10));
const byPos = <T extends { posId: string }>(rows: T[]) => new Map(rows.map((r) => [r.posId, r]));

/** Compose la vue de gestion de plusieurs points en un nombre fixe de requêtes. */
@Injectable()
export class ManagedPosService {
  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  /** `list` : points chargés avec leurs relations vendor, zone, zone.category et zone.city. */
  async build(list: PointOfSale[], now = new Date()): Promise<ManagedPos[]> {
    if (!list.length) return [];
    const ids = list.map((p) => p.id);
    const today = businessDate(now);
    const at = (offset: number) => localToInstant(addDays(today, offset), 0);
    const countries = [...new Set(list.map((p) => p.zone?.city?.countryId).filter((c): c is string => !!c))];

    const [contactRows, scanRows, dishRows, reviewRows, specials, overrides, holidays] = await Promise.all([
      this.ds.getRepository(ContactEvent).createQueryBuilder('c')
        .select('c.posId', 'posId')
        .addSelect('SUM(CASE WHEN c.createdAt >= :d7 AND c.createdAt < :d0 THEN 1 ELSE 0 END)', 'd7')
        .addSelect('SUM(CASE WHEN c.createdAt < :d0 THEN 1 ELSE 0 END)', 'd30')
        .addSelect('SUM(CASE WHEN c.createdAt >= :d0 THEN 1 ELSE 0 END)', 'today')
        .addSelect('SUM(CASE WHEN c.createdAt >= :d1 AND c.createdAt < :d0 THEN 1 ELSE 0 END)', 'yesterday')
        .addSelect('SUM(CASE WHEN c.source = :qr AND c.createdAt >= :d7 THEN 1 ELSE 0 END)', 'qr')
        .where('c.posId IN (:...ids) AND c.isCounted = :counted AND c.createdAt >= :d30')
        .setParameters({ ids, counted: true, d0: at(0), d1: at(-1), d7: at(-7), d30: at(-30), qr: ContactSource.QR })
        .groupBy('c.posId')
        .getRawMany<{ posId: string; d7: string; d30: string; today: string; yesterday: string; qr: string }>(),
      this.ds.getRepository(PosDailyStats).createQueryBuilder('s')
        .select('s.posId', 'posId').addSelect('SUM(s.qrScans)', 'n')
        .where('s.posId IN (:...ids) AND s.businessDate >= :from', { ids, from: addDays(today, -7) })
        .groupBy('s.posId').getRawMany<{ posId: string; n: string }>(),
      this.ds.getRepository(Dish).createQueryBuilder('d')
        .select('d.posId', 'posId').addSelect('COUNT(*)', 'n')
        .where('d.posId IN (:...ids)', { ids })
        .groupBy('d.posId').getRawMany<{ posId: string; n: string }>(),
      this.ds.getRepository(Review).createQueryBuilder('r')
        .select('r.posId', 'posId').addSelect('AVG(r.rating)', 'avg').addSelect('COUNT(*)', 'n')
        .where('r.posId IN (:...ids) AND r.status = :st', { ids, st: ReviewStatus.PUBLISHED })
        .groupBy('r.posId').getRawMany<{ posId: string; avg: string; n: string }>(),
      this.ds.getRepository(DailySpecial).find({ where: { posId: In(ids), businessDate: today }, relations: ['dish'] }),
      this.ds.getRepository(PosDayOverride).find({
        where: { posId: In(ids), businessDate: Between(addDays(today, -1), addDays(today, 8)) },
      }),
      countries.length ? this.ds.getRepository(PublicHoliday).find({ where: { countryId: In(countries) } }) : Promise.resolve([]),
    ]);
    const contacts = byPos(contactRows);
    const scans = byPos(scanRows);
    const dishes = byPos(dishRows);
    const reviews = byPos(reviewRows);

    return list.map((p) => {
      const c = contacts.get(p.id);
      const r = reviews.get(p.id);
      // Un plat supprimé n'est pas chargé par la relation : on ne le montre plus comme plat du jour.
      const special = specials.find((s) => s.posId === p.id && s.dish);
      const exceptions = overrides.filter((o) => o.posId === p.id).map((o) => ({
        businessDate: day(o.businessDate), isClosed: o.isClosed, ranges: (o.ranges as unknown as TimeRange[] | null) ?? null,
      }));
      const current = exceptions.find((o) => o.businessDate === today);
      const openingHours = (p.openingHours ?? {}) as OpeningHours;
      return {
        id: p.id, slug: p.slug, name: p.name, type: p.type, status: p.status,
        zoneId: p.zoneId, zoneName: p.zone?.name ?? '—', zoneCategory: p.zone?.category?.code ?? 'A',
        neighborhoodId: p.neighborhoodId, isMainPos: p.vendor?.mainPosId === p.id,
        openStatus: getOpenStatus({
          openingHours, holidayPolicy: p.holidayPolicy, overrides: exceptions,
          holidays: holidays.filter((h) => h.countryId === p.zone?.city?.countryId).map((h) => day(h.date)),
        }, now),
        openingHours, holidayPolicy: p.holidayPolicy,
        todayOverride: current ? { isClosed: current.isClosed, ranges: current.ranges } : null,
        special: special ? { dishId: special.dishId, name: special.dish.name, priceXof: special.priceTodayXof ?? special.dish.priceXof } : null,
        delivers: p.delivers, qrCode: p.qrCode, pricesCheckedAt: p.pricesCheckedAt, hoursConfirmedAt: p.hoursConfirmedAt,
        contacts7d: Number(c?.d7 ?? 0), contacts30: Number(c?.d30 ?? 0),
        contactsToday: Number(c?.today ?? 0), contactsYesterday: Number(c?.yesterday ?? 0),
        qrScans7d: Number(scans.get(p.id)?.n ?? 0), qrOrders7d: Number(c?.qr ?? 0),
        dishCount: Number(dishes.get(p.id)?.n ?? 0),
        rating: r ? { avg: Math.round(Number(r.avg) * 10) / 10, count: Number(r.n) } : null,
        responseRate: p.responseRate, version: p.version,
      };
    });
  }
}
