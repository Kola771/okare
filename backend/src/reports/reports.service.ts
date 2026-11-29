import {
  Injectable,
  Logger,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Report } from '@/entities/report.entity';
import { CreateReportDto } from './dto/create-report.dto';
import { ResolveReportDto } from './dto/resolve-report.dto';

/**
 * Service CRUD pour la table "reports" (signalements utilisateurs).
 *
 * - Un signalement cible un point de vente, un avis, un plat ou un autre utilisateur.
 * - Raisons : contenu inapproprié, fausse info, spam, etc. (enum ReportReason).
 * - Workflow : OPEN → RESOLVED / DISMISSED (résolution par un admin).
 */
@Injectable()
export class ReportsService {
  private readonly logger = new Logger(ReportsService.name);

  constructor(
    @InjectRepository(Report)
    private readonly repo: Repository<Report>,
  ) {}

  /** Retourne les 200 signalements les plus récents avec leurs auteurs. */
  async findAll(): Promise<Report[]> {
    try {
      return await this.repo.find({
        order: { createdAt: 'DESC' },
        relations: ['user'],
        take: 200,
      });
    } catch (error) {
      this.logger.error('Erreur récupération signalements', error);
      throw new InternalServerErrorException('Impossible de récupérer les signalements.');
    }
  }

  /** Retourne uniquement les signalements ouverts (non résolus). */
  async findOpen(): Promise<Report[]> {
    try {
      return await this.repo.find({
        where: { status: 'OPEN' as any },
        order: { createdAt: 'DESC' },
        relations: ['user'],
      });
    } catch (error) {
      this.logger.error('Erreur récupération signalements ouverts', error);
      throw new InternalServerErrorException('Impossible de récupérer les signalements.');
    }
  }

  /** Récupère un signalement par son UUID. */
  async findOne(id: string): Promise<Report> {
    try {
      const report = await this.repo.findOne({
        where: { id },
        relations: ['user'],
      });
      if (!report) throw new NotFoundException('Signalement introuvable.');
      return report;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur récupération signalement ${id}`, error);
      throw new InternalServerErrorException('Impossible de récupérer ce signalement.');
    }
  }

  /** Crée un nouveau signalement. L'auteur est enregistré automatiquement. */
  async create(dto: CreateReportDto, userId: string): Promise<Report> {
    try {
      const report = this.repo.create({ ...dto, userId });
      return await this.repo.save(report);
    } catch (error) {
      this.logger.error('Erreur création signalement', error);
      throw new InternalServerErrorException('Impossible de créer ce signalement.');
    }
  }

  /** Résout un signalement (RESOLVED ou DISMISSED) avec une note optionnelle. */
  async resolve(id: string, dto: ResolveReportDto, userId: string): Promise<Report> {
    try {
      const report = await this.findOne(id);
      report.status = dto.status;
      report.resolution = dto.resolution ?? null;
      report.resolvedById = userId;
      report.resolvedAt = new Date();
      return await this.repo.save(report);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur résolution signalement ${id}`, error);
      throw new InternalServerErrorException('Impossible de résoudre ce signalement.');
    }
  }
}
