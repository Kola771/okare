import { Injectable, Logger, InternalServerErrorException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull } from 'typeorm';
import { PointOfSale, PosStatus } from '@/entities/point-of-sale.entity';
import { ContactEvent } from '@/entities/contact-event.entity';
import { PosDailyStats } from '@/entities/pos-daily-stats.entity';
import { Review, ReviewStatus } from '@/entities/review.entity';
import { AuditLog } from '@/entities/audit-log.entity';
import { Report, ReportStatus } from '@/entities/report.entity';
import { User } from '@/entities/user.entity';
import { Zone } from '@/entities/zone.entity';

const OBJECTIVE_POS = 340;

interface DashboardQuery {
  from?: string;
  to?: string;
}

export interface AdminDashboardDto {
  greetName: string;
  place: string;
  period: { from: string; to: string; days: number };
  contacts30: number;
  contactsPrev30: number;
  confirmed30: number;
  confirmedPrev30: number;
  rating: { avg: number; count: number } | null;
  publishedPos: number;
  newPos7d: number;
  objectivePos: number;
  byDay: { date: string; contacts: number }[];
  topDishes: { name: string; contacts: number }[];
  watchlist: { posId: string; name: string; type: string; zone: string; problem: string }[];
  activity: { id: string; who: string; what: string; at: string }[];
}

@Injectable()
export class AdminDashboardService {
  private readonly logger = new Logger(AdminDashboardService.name);

  constructor(
    @InjectRepository(PointOfSale) private readonly posRepo: Repository<PointOfSale>,
    @InjectRepository(ContactEvent) private readonly contactRepo: Repository<ContactEvent>,
    @InjectRepository(PosDailyStats) private readonly statsRepo: Repository<PosDailyStats>,
    @InjectRepository(Review) private readonly reviewRepo: Repository<Review>,
    @InjectRepository(AuditLog) private readonly auditRepo: Repository<AuditLog>,
    @InjectRepository(Report) private readonly reportRepo: Repository<Report>,
    @InjectRepository(User) private readonly userRepo: Repository<User>,
    @InjectRepository(Zone) private readonly zoneRepo: Repository<Zone>,
  ) {}

  async getDashboard(caller: User, q: DashboardQuery): Promise<AdminDashboardDto> {
    try {
      const today = toDateStr(new Date());
      const to = q.to && q.to <= today ? q.to : addDays(today, -1);
      const from = q.from && q.from <= to ? q.from : addDays(to, -29);
      const days = daysBetween(from, to);
      const prevTo = addDays(from, -1);
      const prevFrom = addDays(prevTo, -(days - 1));

      const [
        contacts30, contactsPrev30,
        confirmed30, confirmedPrev30,
        rating, publishedPos, newPos7d,
        byDay, activity, watchlist,
      ] = await Promise.all([
        this.countContacts(from, to),
        this.countContacts(prevFrom, prevTo),
        this.sumConfirmed(from, to),
        this.sumConfirmed(prevFrom, prevTo),
        this.avgRating(),
        this.countPublished(),
        this.countNew7d(),
        this.contactsByDay(from, to),
        this.recentActivity(),
        this.buildWatchlist(),
      ]);

      return {
        greetName: caller.fullName?.split(' ')[0] ?? '',
        place: 'Toutes les zones',
        period: { from, to, days },
        contacts30, contactsPrev30,
        confirmed30, confirmedPrev30,
        rating, publishedPos, newPos7d,
        objectivePos: OBJECTIVE_POS,
        byDay,
        topDishes: [],
        watchlist,
        activity,
      };
    } catch (error) {
      this.logger.error('getDashboard failed', error);
      throw new InternalServerErrorException('Impossible de charger le tableau de bord.');
    }
  }

  private async countContacts(from: string, to: string): Promise<number> {
    const { count } = await this.contactRepo.createQueryBuilder('c')
      .select('COUNT(*)', 'count')
      .where('c.createdAt >= :from AND c.createdAt < :toNext', { from, toNext: addDays(to, 1) })
      .getRawOne() ?? { count: 0 };
    return Number(count);
  }

  private async sumConfirmed(from: string, to: string): Promise<number> {
    const { total } = await this.statsRepo.createQueryBuilder('s')
      .select('COALESCE(SUM(s.confirmedOrders), 0)', 'total')
      .where('s.businessDate >= :from AND s.businessDate <= :to', { from, to })
      .getRawOne() ?? { total: 0 };
    return Number(total);
  }

  private async avgRating(): Promise<{ avg: number; count: number } | null> {
    const { avg, cnt } = await this.reviewRepo.createQueryBuilder('r')
      .select('AVG(r.rating)', 'avg')
      .addSelect('COUNT(*)', 'cnt')
      .where('r.status = :s', { s: ReviewStatus.PUBLISHED })
      .getRawOne() ?? { avg: null, cnt: 0 };
    const count = Number(cnt);
    if (!count) return null;
    return { avg: Math.round(Number(avg) * 10) / 10, count };
  }

  private async countPublished(): Promise<number> {
    return this.posRepo.count({ where: { status: PosStatus.PUBLISHED, deletedAt: IsNull() } });
  }

  private async countNew7d(): Promise<number> {
    const d7 = addDays(toDateStr(new Date()), -7);
    const { cnt } = await this.posRepo.createQueryBuilder('p')
      .select('COUNT(*)', 'cnt')
      .where('p.deletedAt IS NULL AND p.publishedAt >= :d', { d: d7 })
      .getRawOne() ?? { cnt: 0 };
    return Number(cnt);
  }

  private async contactsByDay(from: string, to: string): Promise<{ date: string; contacts: number }[]> {
    const rows = await this.contactRepo.createQueryBuilder('c')
      .select('DATE(c.createdAt)', 'date')
      .addSelect('COUNT(*)', 'contacts')
      .where('c.createdAt >= :from AND c.createdAt < :toNext', { from, toNext: addDays(to, 1) })
      .groupBy('DATE(c.createdAt)')
      .orderBy('DATE(c.createdAt)', 'ASC')
      .getRawMany<{ date: string; contacts: string }>();
    return rows.map((r) => ({ date: toDateStr(new Date(r.date)), contacts: Number(r.contacts) }));
  }

  private async recentActivity(): Promise<{ id: string; who: string; what: string; at: string }[]> {
    const logs = await this.auditRepo.find({ order: { createdAt: 'DESC' }, take: 6 });
    const actorIds = [...new Set(logs.filter((a) => a.actorId).map((a) => a.actorId!))];
    const users = actorIds.length ? await this.userRepo.findByIds(actorIds) : [];
    const nameOf = (id: string | null) => (id ? users.find((u) => u.id === id)?.fullName ?? 'Équipe' : 'Système');
    return logs.map((a) => ({
      id: a.id, what: a.action, who: nameOf(a.actorId), at: a.createdAt.toISOString(),
    }));
  }

  private async buildWatchlist(): Promise<{ posId: string; name: string; type: string; zone: string; problem: string }[]> {
    const now = Date.now();
    const allPos = await this.posRepo.find({ where: { deletedAt: IsNull() }, relations: ['zone'] });
    const posIds = allPos.map((p) => p.id);
    const openReports = posIds.length
      ? await this.reportRepo.createQueryBuilder('r')
        .select('r.posId', 'posId')
        .addSelect('COUNT(*)', 'cnt')
        .where('r.posId IN (:...ids) AND r.posId IS NOT NULL AND r.status = :s', { ids: posIds, s: ReportStatus.OPEN })
        .groupBy('r.posId')
        .getRawMany<{ posId: string; cnt: string }>()
      : [];
    const reportMap = new Map(openReports.map((r) => [r.posId, Number(r.cnt)]));

    const result: { posId: string; name: string; type: string; zone: string; problem: string }[] = [];
    for (const p of allPos) {
      const ref = p.pricesCheckedAt ?? p.createdAt;
      const stale = Math.floor((now - ref.getTime()) / 86_400_000);
      const reports = reportMap.get(p.id) ?? 0;
      const problem = p.responseRate != null && p.responseRate < 0.5
        ? `Réponse ${Math.round(p.responseRate * 100)} %`
        : reports ? `${reports} signalement${reports > 1 ? 's' : ''}`
        : stale > 14 ? `Prix non vérifiés depuis ${stale} j`
        : null;
      if (problem) result.push({ posId: p.id, name: p.name, type: p.type, zone: p.zone?.name ?? '', problem });
      if (result.length >= 6) break;
    }
    return result;
  }
}

function toDateStr(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function addDays(dateStr: string, n: number): string {
  const d = new Date(dateStr + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return toDateStr(d);
}

function daysBetween(from: string, to: string): number {
  return Math.round((new Date(to).getTime() - new Date(from).getTime()) / 86_400_000) + 1;
}
