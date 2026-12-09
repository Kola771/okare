import {
  Injectable,
  Logger,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Vendor } from '@/entities/vendor.entity';
import { User } from '@/entities/user.entity';
import { CreateVendorDto } from './dto/create-vendor.dto';
import { UpdateVendorDto } from './dto/update-vendor.dto';
import { ImportVendorRowDto } from './dto/import-vendor-row.dto';

/**
 * Service CRUD pour la table "vendors" (vendeurs).
 *
 * - Utilise le repository TypeORM → fonctionne sur PostgreSQL et MySQL.
 * - Toutes les fonctions utilisent un try/catch.
 * - Les erreurs SQL ne sont jamais exposées à l'utilisateur.
 * - Soft delete : les vendeurs ne sont jamais supprimés physiquement (deletedAt).
 * - Le champ createdById est renseigné lors de la création.
 */
@Injectable()
export class VendorsService {
  private readonly logger = new Logger(VendorsService.name);

  constructor(
    @InjectRepository(Vendor)
    private readonly repo: Repository<Vendor>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
  ) {}

  /** Retourne tous les vendeurs actifs (non supprimés) triés par nom. ?q filtre par nom ou téléphone. */
  async findAll(q?: string): Promise<Vendor[]> {
    try {
      const qb = this.repo.createQueryBuilder('v')
        .leftJoinAndSelect('v.user', 'user')
        .where('v.deletedAt IS NULL')
        .orderBy('v.displayName', 'ASC');
      if (q?.trim()) {
        const like = `%${q.trim().toLowerCase()}%`;
        qb.andWhere('(LOWER(v.displayName) LIKE :q OR LOWER(v.contactName) LIKE :q OR v.contactPhone LIKE :q)', { q: like });
      }
      return await qb.getMany();
    } catch (error) {
      this.logger.error('Erreur lors de la récupération des vendeurs', error);
      throw new InternalServerErrorException('Impossible de récupérer la liste des vendeurs.');
    }
  }

  /** Retourne un vendeur par son UUID. */
  async findOne(id: string): Promise<Vendor> {
    try {
      const vendor = await this.repo.findOne({
        where: { id },
        relations: ['user'],
      });

      if (!vendor) {
        throw new NotFoundException('Vendeur introuvable.');
      }

      return vendor;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur lors de la récupération du vendeur ${id}`, error);
      throw new InternalServerErrorException('Impossible de récupérer ce vendeur.');
    }
  }

  /**
   * Crée un nouveau vendeur.
   * - Enregistre l'ID de l'utilisateur qui l'a créé dans createdById.
   */
  async create(dto: CreateVendorDto, userId: string): Promise<Vendor> {
    try {
      const vendor = this.repo.create({
        ...dto,
        createdById: userId,
      });

      return await this.repo.save(vendor);
    } catch (error) {
      this.logger.error('Erreur lors de la création du vendeur', error);
      throw new InternalServerErrorException('Impossible de créer ce vendeur.');
    }
  }

  /** Met à jour un vendeur existant. */
  async update(id: string, dto: UpdateVendorDto): Promise<Vendor> {
    try {
      const vendor = await this.findOne(id);

      Object.assign(vendor, dto);

      return await this.repo.save(vendor);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur lors de la modification du vendeur ${id}`, error);
      throw new InternalServerErrorException('Impossible de modifier ce vendeur.');
    }
  }

  /** Soft-delete un vendeur (renseigne deletedAt sans supprimer physiquement). */
  async remove(id: string): Promise<{ message: string }> {
    try {
      const vendor = await this.findOne(id);

      await this.repo.softRemove(vendor);

      return { message: 'Vendeur supprimé avec succès.' };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur lors de la suppression du vendeur ${id}`, error);
      throw new InternalServerErrorException('Impossible de supprimer ce vendeur.');
    }
  }

  /**
   * Import en masse de vendeurs depuis un fichier XLS.
   *
   * Pour chaque ligne :
   * 1. Cherche si addedBy (e-mail) correspond à un utilisateur existant
   *    → si oui, l'enregistre comme followedById (la personne qui a amené le vendeur)
   * 2. Construit le displayName = "firstName lastName"
   * 3. Crée le vendeur avec createdById = l'utilisateur qui lance l'import
   *
   * Retourne un résumé : nombre créés, nombre échoués, et les lignes en erreur.
   */
  async bulkImport(
    rows: ImportVendorRowDto[],
    createdById: string,
  ): Promise<{ created: number; failed: number; errors: { index: number; reason: string }[] }> {
    let created = 0;
    const errors: { index: number; reason: string }[] = [];

    for (let i = 0; i < rows.length; i++) {
      try {
        const row = rows[i];

        // Cherche l'utilisateur qui a amené ce vendeur via son e-mail
        let followedById: string | null = null;
        if (row.addedBy) {
          const referrer = await this.userRepo.findOne({
            where: { email: row.addedBy },
          });
          if (referrer) followedById = referrer.id;
        }

        const vendor = this.repo.create({
          displayName: `${row.firstName} ${row.lastName}`.trim(),
          contactName: `${row.firstName} ${row.lastName}`.trim(),
          contactPhone: row.phone,
          email: row.email || null,
          followedById,
          createdById,
          notes: row.consent ? 'Accord donné' : 'Pas encore d\'accord',
        });

        await this.repo.save(vendor);
        created++;
      } catch (error) {
        this.logger.error(`Erreur import vendeur ligne ${i}`, error);
        errors.push({ index: i, reason: 'Erreur lors de la création.' });
      }
    }

    return { created, failed: errors.length, errors };
  }

  /** Restaure un vendeur supprimé (soft-delete). Réservé au SUPER_ADMIN. */
  async restore(id: string): Promise<Vendor> {
    try {
      await this.repo.restore(id);

      const vendor = await this.repo.findOne({
        where: { id },
        relations: ['user'],
      });

      if (!vendor) {
        throw new NotFoundException('Vendeur introuvable.');
      }

      return vendor;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur lors de la restauration du vendeur ${id}`, error);
      throw new InternalServerErrorException('Impossible de restaurer ce vendeur.');
    }
  }
}
