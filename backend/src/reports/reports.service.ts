import {
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { Report, ReportReason } from '@/entities/report.entity';
import { PointOfSale } from '@/entities/point-of-sale.entity';
import { AuditLog } from '@/entities/audit-log.entity';
import { User } from '@/entities/user.entity';
import { CreateReportDto } from './dto/create-report.dto';
import { ResolveReportDto } from './dto/resolve-report.dto';

export interface AdminReportRow {
  id: string;
  posName: string;
  posType: string;
  zone: string;
  reason: string;
  comment: string | null;
  at: string;
  status: string;
  effect: string;
  resolution: string | null;
}

const EFFECT: Partial<Record<string, string>> = {
  FRAUD: 'Masqué automatiquement',
  FOOD_SAFETY: 'Masqué automatiquement',
  INAPPROPRIATE: 'Masqué automatiquement',
  CLOSED_TODAY: 'Peut-être fermé',
  NO_ANSWER: 'Agent prévenu',
};

@Injectable()
export class ReportsService {
  private readonly logger = new Logger(ReportsService.name);

  constructor(
    @InjectRepository(Report)
    private readonly repo: Repository<Report>,
    @InjectRepository(PointOfSale)
    private readonly posRepo: Repository<PointOfSale>,
    @InjectRepository(AuditLog)
    private readonly auditRepo: Repository<AuditLog>,
  ) {}

  async findAllForAdmin(): Promise<AdminReportRow[]> {
    const reports = await this.repo.find({
      order: { createdAt: 'DESC' },
      take: 500,
    });
    if (!reports.length) return [];

    const posIds = [...new Set(reports.map((r) => r.posId).filter(Boolean))] as string[];
    const posList = posIds.length
      ? await this.posRepo.find({ where: { id: In(posIds) }, relations: ['zone'], withDeleted: true })
      : [];
    const posMap = new Map(posList.map((p) => [p.id, p]));

    return reports.map((r) => {
      const pos = r.posId ? posMap.get(r.posId) : undefined;
      return {
        id: r.id,
        posName: pos?.name ?? '—',
        posType: pos?.type ?? '',
        zone: pos?.zone?.name ?? '',
        reason: r.reason,
        comment: r.comment,
        at: r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt),
        status: r.status,
        effect: EFFECT[r.reason] ?? 'À vérifier',
        resolution: r.resolution,
      };
    });
  }

  async findOne(id: string): Promise<Report> {
    const report = await this.repo.findOne({ where: { id } });
    if (!report) throw new NotFoundException('Signalement introuvable.');
    return report;
  }

  async create(dto: CreateReportDto, userId: string): Promise<Report> {
    const report = this.repo.create({ ...dto, userId });
    return this.repo.save(report);
  }

  async resolve(id: string, dto: ResolveReportDto, user: User): Promise<{ ok: true }> {
    const report = await this.findOne(id);
    const before = { status: report.status, resolution: report.resolution };
    report.status = dto.status;
    report.resolution = dto.resolution ?? null;
    report.resolvedById = user.id;
    report.resolvedAt = new Date();
    await this.repo.save(report);

    await this.auditRepo.save(this.auditRepo.create({
      actorId: user.id,
      actorRole: user.role,
      action: `report.${dto.status.toLowerCase()}`,
      entityType: 'Report',
      entityId: id,
      before,
      after: { status: dto.status, resolution: dto.resolution ?? null },
    })).catch((e) => this.logger.warn('Audit log failed', e));

    return { ok: true };
  }
}
