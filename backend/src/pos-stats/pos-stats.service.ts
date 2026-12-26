import {
  Injectable,
  Logger,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, In, Repository } from 'typeorm';
import { PosDailyStats } from '@/entities/pos-daily-stats.entity';
import { PosDishDailyStats } from '@/entities/pos-dish-daily-stats.entity';
import { Dish } from '@/entities/dish.entity';
import { PointOfSale } from '@/entities/point-of-sale.entity';
import { UpsertPosStatsDto } from './dto/upsert-pos-stats.dto';

export interface StatsReport {
  from: string;
  to: string;
  contacts: number;
  previousContacts: number;
  uniqueClients: number;
  confirmedOrders: number;
  views: number;
  whatsapp: number;
  calls: number;
  qrScans: number;
  responseRate: number | null;
  byDay: { date: string; contacts: number }[];
  byDish: { name: string; contacts: number; confirmed: number }[];
  byPos: { posId: string; name: string; contacts: number; responseRate: number | null; openDays: number; days: number }[];
}

@Injectable()
export class PosStatsService {
  private readonly logger = new Logger(PosStatsService.name);

  constructor(
    @InjectRepository(PosDailyStats) private readonly repo: Repository<PosDailyStats>,
    @InjectRepository(PosDishDailyStats) private readonly dishStatsRepo: Repository<PosDishDailyStats>,
    @InjectRepository(Dish) private readonly dishRepo: Repository<Dish>,
    @InjectRepository(PointOfSale) private readonly posRepo: Repository<PointOfSale>,
  ) {}

  async findByPos(posId: string, from: string, to: string): Promise<PosDailyStats[]> {
    try {
      return await this.repo.find({
        where: { posId, businessDate: Between(from, to) },
        order: { businessDate: 'ASC' },
      });
    } catch (error) {
      this.logger.error(`Erreur récup stats POS ${posId}`, error);
      throw new InternalServerErrorException('Impossible de récupérer les stats.');
    }
  }

  async findOne(posId: string, date: string): Promise<PosDailyStats> {
    try {
      const row = await this.repo.findOne({ where: { posId, businessDate: date } });
      if (!row) throw new NotFoundException('Stats introuvables.');
      return row;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur récup stats POS ${posId} ${date}`, error);
      throw new InternalServerErrorException('Impossible de récupérer les stats.');
    }
  }

  async upsert(dto: UpsertPosStatsDto): Promise<PosDailyStats> {
    try {
      const existing = await this.repo.findOne({ where: { posId: dto.posId, businessDate: dto.businessDate } });
      if (existing) {
        Object.assign(existing, dto);
        return await this.repo.save(existing);
      }
      const row = this.repo.create(dto);
      return await this.repo.save(row);
    } catch (error) {
      this.logger.error('Erreur upsert stats POS', error);
      throw new InternalServerErrorException('Impossible de sauvegarder les stats.');
    }
  }

  async getReport(posIds: string[], from: string, to: string): Promise<StatsReport> {
    const len = daysInclusive(from, to);
    const prevFrom = addDays(from, -len);
    const prevTo = addDays(from, -1);

    const [rows, prevRows, dishRows, dishes, posList] = await Promise.all([
      this.repo.find({ where: { posId: In(posIds), businessDate: Between(from, to) } }),
      this.repo.find({ where: { posId: In(posIds), businessDate: Between(prevFrom, prevTo) } }),
      this.dishStatsRepo.find({ where: { posId: In(posIds), businessDate: Between(from, to) } }),
      this.dishRepo.find({ where: { posId: In(posIds) }, select: { id: true, name: true }, withDeleted: true }),
      this.posRepo.find({ where: { id: In(posIds) }, select: { id: true, name: true, responseRate: true }, withDeleted: true }),
    ]);

    const sum = (arr: PosDailyStats[], k: keyof PosDailyStats) =>
      arr.reduce((n, r) => n + (Number(r[k]) || 0), 0);
    const contacts = sum(rows, 'whatsappContacts') + sum(rows, 'callContacts');
    const previousContacts = sum(prevRows, 'whatsappContacts') + sum(prevRows, 'callContacts');

    const dishMap = new Map(dishes.map((d) => [d.id, d.name]));
    const byDishMap = new Map<string, { contacts: number; confirmed: number }>();
    for (const r of dishRows) {
      const name = dishMap.get(r.dishId) ?? 'Plat supprimé';
      const cur = byDishMap.get(name) ?? { contacts: 0, confirmed: 0 };
      byDishMap.set(name, { contacts: cur.contacts + r.contacts, confirmed: cur.confirmed + r.confirmed });
    }
    const byDish = [...byDishMap.entries()]
      .map(([name, v]) => ({ name, ...v }))
      .sort((a, b) => b.contacts - a.contacts);
    const precise = byDish.reduce((n, d) => n + d.contacts, 0);
    if (contacts > precise) byDish.push({ name: 'Plat non précisé', contacts: contacts - precise, confirmed: 0 });

    const dayCount = Math.min(len, 31);
    const byDay = Array.from({ length: dayCount }, (_, i) => {
      const d = addDays(to, -(dayCount - 1 - i));
      const dayRows = rows.filter((r) => r.businessDate === d);
      return { date: d, contacts: dayRows.reduce((n, r) => n + r.whatsappContacts + r.callContacts, 0) };
    });

    const posMap = new Map(posList.map((p) => [p.id, p]));
    const byPos = posIds.map((id) => {
      const p = posMap.get(id);
      const posRows = rows.filter((r) => r.posId === id);
      const posContacts = posRows.reduce((n, r) => n + r.whatsappContacts + r.callContacts, 0);
      return {
        posId: id, name: p?.name ?? '—', contacts: posContacts,
        responseRate: p?.responseRate ?? null,
        openDays: posRows.filter((r) => r.whatsappContacts + r.callContacts > 0).length,
        days: len,
      };
    });

    return {
      from, to, contacts, previousContacts,
      uniqueClients: sum(rows, 'uniqueClients'),
      confirmedOrders: sum(rows, 'confirmedOrders'),
      views: sum(rows, 'views'),
      whatsapp: sum(rows, 'whatsappContacts'),
      calls: sum(rows, 'callContacts'),
      qrScans: sum(rows, 'qrScans'),
      responseRate: posIds.length === 1 ? (posMap.get(posIds[0])?.responseRate ?? null) : null,
      byDay, byDish, byPos,
    };
  }
}

function addDays(date: string, n: number): string {
  const d = new Date(date + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function daysInclusive(from: string, to: string): number {
  return Math.max(1, Math.round((new Date(to + 'T12:00:00Z').getTime() - new Date(from + 'T12:00:00Z').getTime()) / 86_400_000) + 1);
}
