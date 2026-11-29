import {
  Injectable,
  Logger,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ResponseTest } from '@/entities/response-test.entity';
import { CreateResponseTestDto } from './dto/create-response-test.dto';
import { UpdateResponseTestDto } from './dto/update-response-test.dto';

/**
 * Service CRUD pour la table "response_tests" (tests de réactivité).
 *
 * - Un agent terrain envoie un test à un point de vente pour mesurer sa réactivité.
 * - Enregistre le temps de réponse et la note (score).
 * - Compatible PostgreSQL et MySQL via TypeORM.
 */
@Injectable()
export class ResponseTestsService {
  private readonly logger = new Logger(ResponseTestsService.name);

  constructor(
    @InjectRepository(ResponseTest)
    private readonly repo: Repository<ResponseTest>,
  ) {}

  /** Retourne les tests d'un point de vente, les plus récents en premier. */
  async findByPos(posId: string): Promise<ResponseTest[]> {
    try {
      return await this.repo.find({
        where: { posId },
        order: { sentAt: 'DESC' },
      });
    } catch (error) {
      this.logger.error(`Erreur récupération tests POS ${posId}`, error);
      throw new InternalServerErrorException('Impossible de récupérer les tests.');
    }
  }

  /** Récupère un test par son UUID avec sa relation point de vente. */
  async findOne(id: string): Promise<ResponseTest> {
    try {
      const test = await this.repo.findOne({ where: { id }, relations: ['pointOfSale'] });
      if (!test) throw new NotFoundException('Test introuvable.');
      return test;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur récupération test ${id}`, error);
      throw new InternalServerErrorException('Impossible de récupérer ce test.');
    }
  }

  /** Crée un test de réactivité. L'agent est enregistré automatiquement. */
  async create(dto: CreateResponseTestDto, agentId: string): Promise<ResponseTest> {
    try {
      const test = this.repo.create({ ...dto, agentId });
      return await this.repo.save(test);
    } catch (error) {
      this.logger.error('Erreur création test', error);
      throw new InternalServerErrorException('Impossible de créer ce test.');
    }
  }

  /** Met à jour un test (temps de réponse, score, notes). */
  async update(id: string, dto: UpdateResponseTestDto): Promise<ResponseTest> {
    try {
      const test = await this.findOne(id);
      Object.assign(test, dto);
      return await this.repo.save(test);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur modification test ${id}`, error);
      throw new InternalServerErrorException('Impossible de modifier ce test.');
    }
  }
}
