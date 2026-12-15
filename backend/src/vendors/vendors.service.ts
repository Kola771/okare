import {
  Injectable,
  Logger,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Vendor } from '@/entities/vendor.entity';
import { User } from '@/entities/user.entity';
import { AuditLog } from '@/entities/audit-log.entity';
import { Neighborhood } from '@/entities/neighborhood.entity';
import { PosStatus, PosType } from '@/entities/point-of-sale.entity';
import { CatalogService } from '@/catalog/catalog.service';
import { businessDate, daysInclusive } from '@/catalog/rules/time';
import { PointsOfSaleService } from '@/points-of-sale/points-of-sale.service';
import { ManagedPosService, type ManagedPos } from '@/points-of-sale/managed-pos.service';
import { CreateVendorDto } from './dto/create-vendor.dto';
import { UpdateVendorDto } from './dto/update-vendor.dto';
import { ImportVendorRowDto } from './dto/import-vendor-row.dto';
import { UpdateMyVendorDto } from './dto/update-my-vendor.dto';

/** Accueil du vendeur (même forme que `VendorHome` dans frontend/src/lib/api/seller-dto.ts). */
export interface VendorHome {
  vendorId: string; displayName: string; contactName: string | null;
  vendorEmail: string | null; vendorPhone: string | null;
  agentName: string | null; agentPhone: string | null;
  vendorAgeDays: number; contactsToday: number; contactsYesterday: number;
  points: ManagedPos[]; isParticulier: boolean;
  zones: { id: string; name: string; category: string; center: { lat: number; lng: number } | null; neighborhoods: string[]; points: string[] }[];
}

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
    @InjectRepository(AuditLog)
    private readonly auditRepo: Repository<AuditLog>,
    @InjectRepository(Neighborhood)
    private readonly neighborhoodRepo: Repository<Neighborhood>,
    private readonly posService: PointsOfSaleService,
    private readonly managed: ManagedPosService,
    private readonly catalog: CatalogService,
  ) {}

  /** Accueil du vendeur connecté. Un compte sans fiche reçoit une vue vide (« aucun point de vente »). */
  async getMe(user: User): Promise<VendorHome> {
    const vendor = await this.repo.findOne({ where: { userId: user.id } });
    if (!vendor) {
      return {
        vendorId: '', displayName: user.fullName ?? 'Mon commerce', contactName: user.fullName,
        vendorEmail: null, vendorPhone: null,
        agentName: null, agentPhone: null,
        vendorAgeDays: 0, contactsToday: 0, contactsYesterday: 0, points: [], isParticulier: false, zones: [],
      };
    }
    const rows = (await this.posService.findByVendor(vendor.id)).filter((p) => p.status !== PosStatus.ARCHIVED);
    rows.forEach((p) => { p.vendor = vendor; });
    const neighborhoodIds = [...new Set(rows.map((p) => p.neighborhoodId).filter((n): n is string => !!n))];
    const now = new Date();
    const [points, agent] = await Promise.all([
      this.managed.build(rows, now),
      vendor.followedById
        ? this.userRepo.findOne({ where: { id: vendor.followedById }, select: { id: true, fullName: true, phone: true } })
        : null,
    ]);
    const neighborhoods = neighborhoodIds.length ? await this.neighborhoodRepo.find({ where: { id: In(neighborhoodIds) } }) : [];
    const catalogZones = rows.length ? await this.catalog.getZones() : [];
    const since = vendor.firstPublishedAt ?? rows.map((p) => p.createdAt).sort((a, b) => a.getTime() - b.getTime())[0] ?? null;

    return {
      vendorId: vendor.id, displayName: vendor.displayName, contactName: vendor.contactName,
      vendorEmail: vendor.email, vendorPhone: vendor.contactPhone,
      agentName: agent?.fullName ?? null, agentPhone: agent?.phone ?? null,
      vendorAgeDays: since ? daysInclusive(businessDate(since), businessDate(now)) - 1 : 0,
      contactsToday: points.reduce((n, p) => n + p.contactsToday, 0),
      contactsYesterday: points.reduce((n, p) => n + p.contactsYesterday, 0),
      points,
      isParticulier: rows.some((p) => p.type === PosType.PARTICULIER),
      zones: [...new Set(points.map((p) => p.zoneId))].map((zoneId) => {
        const inZone = points.filter((p) => p.zoneId === zoneId);
        const ids = new Set(inZone.map((p) => p.neighborhoodId));
        return {
          id: zoneId, name: inZone[0].zoneName, category: inZone[0].zoneCategory,
          center: catalogZones.find((z) => z.id === zoneId)?.center ?? null,
          neighborhoods: neighborhoods.filter((n) => ids.has(n.id)).map((n) => n.name),
          points: inZone.map((p) => p.name),
        };
      }),
    };
  }

  /** Le vendeur connecté modifie sa propre fiche. */
  async updateMe(user: User, dto: UpdateMyVendorDto): Promise<{ ok: true }> {
    const vendor = await this.repo.findOne({ where: { userId: user.id } });
    if (!vendor) throw new NotFoundException("Ton compte n'est relié à aucune fiche vendeur.");
    const before = { displayName: vendor.displayName, contactName: vendor.contactName, email: vendor.email };
    const patch: Partial<Pick<Vendor, 'displayName' | 'contactName' | 'email'>> = {};
    if (dto.displayName !== undefined) patch.displayName = dto.displayName.trim();
    if (dto.contactName !== undefined) patch.contactName = dto.contactName.trim() || null;
    if (dto.email !== undefined) patch.email = dto.email.trim().toLowerCase() || null;
    if (Object.keys(patch).length > 0) await this.repo.update(vendor.id, patch);
    const after = { displayName: patch.displayName ?? vendor.displayName, contactName: patch.contactName ?? vendor.contactName, email: patch.email ?? vendor.email };
    await this.auditRepo.save(this.auditRepo.create({
      actorId: user.id, actorRole: user.role, action: 'vendor.update', entityType: 'Vendor', entityId: vendor.id,
      before, after,
    })).catch((e) => this.logger.warn('Audit log failed', e));
    return { ok: true };
  }

  /** Retourne tous les vendeurs actifs (non supprimés) triés par nom. ?q filtre par nom ou téléphone. */
  async findAll(q?: string): Promise<Vendor[]> {
    try {
      const qb = this.repo.createQueryBuilder('v')
        .leftJoin('v.user', 'user')
        .addSelect(['user.id', 'user.fullName'])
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
