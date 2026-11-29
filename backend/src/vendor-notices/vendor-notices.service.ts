import {
  Injectable,
  Logger,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { VendorNotice } from '@/entities/vendor-notice.entity';
import { CreateVendorNoticeDto } from './dto/create-vendor-notice.dto';
import { UpdateVendorNoticeDto } from './dto/update-vendor-notice.dto';

/**
 * Service CRUD pour la table "vendor_notices" (notifications vendeurs).
 *
 * - Messages envoyés aux vendeurs (WhatsApp, e-mail, in-app) lors des lancements.
 * - Compatible PostgreSQL et MySQL via TypeORM.
 */
@Injectable()
export class VendorNoticesService {
  private readonly logger = new Logger(VendorNoticesService.name);

  constructor(
    @InjectRepository(VendorNotice)
    private readonly repo: Repository<VendorNotice>,
  ) {}

  async findAll(): Promise<VendorNotice[]> {
    try {
      return await this.repo.find({ order: { createdAt: 'DESC' }, take: 200 });
    } catch (error) {
      this.logger.error('Erreur récupération notices', error);
      throw new InternalServerErrorException('Impossible de récupérer les notices.');
    }
  }

  async findByVendor(vendorId: string): Promise<VendorNotice[]> {
    try {
      return await this.repo.find({
        where: { vendorId },
        order: { createdAt: 'DESC' },
      });
    } catch (error) {
      this.logger.error(`Erreur récup notices vendeur ${vendorId}`, error);
      throw new InternalServerErrorException('Impossible de récupérer les notices.');
    }
  }

  async findOne(id: string): Promise<VendorNotice> {
    try {
      const notice = await this.repo.findOne({ where: { id } });
      if (!notice) throw new NotFoundException('Notice introuvable.');
      return notice;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur récup notice ${id}`, error);
      throw new InternalServerErrorException('Impossible de récupérer la notice.');
    }
  }

  async create(dto: CreateVendorNoticeDto): Promise<VendorNotice> {
    try {
      const notice = this.repo.create(dto);
      return await this.repo.save(notice);
    } catch (error) {
      this.logger.error('Erreur création notice', error);
      throw new InternalServerErrorException('Impossible de créer la notice.');
    }
  }

  async update(id: string, dto: UpdateVendorNoticeDto): Promise<VendorNotice> {
    try {
      const notice = await this.findOne(id);
      Object.assign(notice, dto);
      return await this.repo.save(notice);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur mise à jour notice ${id}`, error);
      throw new InternalServerErrorException('Impossible de mettre à jour la notice.');
    }
  }
}
