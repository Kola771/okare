import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { ClaimRequest, ClaimStatus } from '@/entities/claim-request.entity';
import { User, Role } from '@/entities/user.entity';
import { PointOfSale } from '@/entities/point-of-sale.entity';
import { Vendor } from '@/entities/vendor.entity';
import { AuditLog } from '@/entities/audit-log.entity';
import { CreateClaimRequestDto } from './dto/create-claim-request.dto';
import { ReviewClaimDto } from './dto/review-claim.dto';

const CLAIM_EXPIRY_HOURS = 72;
const CLAIM_REQUEST_EXPIRY_DAYS = 7;

export interface AdminClaimRow {
  id: string; status: string; createdAt: string; byCode: boolean;
  vendor: { id: string; name: string; contactName: string | null; phone: string; points: string[] };
  requester: { name: string; phone: string }; samePhone: boolean; reviewedBy: string | null;
}

export interface MyClaimRow {
  id: string; vendorName: string; status: string; createdAt: string; byCode: boolean;
}

@Injectable()
export class ClaimRequestsService {
  private readonly logger = new Logger(ClaimRequestsService.name);

  constructor(
    @InjectRepository(ClaimRequest) private readonly repo: Repository<ClaimRequest>,
    @InjectRepository(User) private readonly userRepo: Repository<User>,
    @InjectRepository(PointOfSale) private readonly posRepo: Repository<PointOfSale>,
    @InjectRepository(Vendor) private readonly vendorRepo: Repository<Vendor>,
    @InjectRepository(AuditLog) private readonly auditRepo: Repository<AuditLog>,
  ) {}

  private async audit(actor: User, action: string, entityType: string, entityId: string, before: unknown, after: unknown) {
    try {
      await this.auditRepo.save(this.auditRepo.create({
        actorId: actor.id, actorRole: actor.role, action, entityType, entityId,
        before: before as Record<string, unknown> | null,
        after: after as Record<string, unknown> | null,
      }));
    } catch (e) {
      this.logger.warn(`Audit log failed: ${action} ${entityId}`, e);
    }
  }

  private async findVendorOrThrow(vendorId: string): Promise<Vendor> {
    const v = await this.vendorRepo.findOneBy({ id: vendorId });
    if (!v || v.deletedAt) throw new NotFoundException('Vendeur introuvable.');
    if (v.userId) throw new ConflictException('Cette fiche est déjà rattachée à un compte.');
    return v;
  }

  private async linkVendor(vendor: Vendor, user: User, actor: User): Promise<void> {
    await this.vendorRepo.update(vendor.id, { userId: user.id });
    if (user.role === Role.CLIENT) await this.userRepo.update(user.id, { role: Role.VENDOR });
    await this.audit(actor, 'vendor.claim', 'Vendor', vendor.id, { userId: null }, { userId: user.id });
  }

  /** Liste enrichie pour le dashboard admin (format AdminClaimRow). */
  async findAllForAdmin(): Promise<AdminClaimRow[]> {
    const claims = await this.repo.find({ order: { createdAt: 'DESC' }, relations: ['vendor'] });
    if (!claims.length) return [];
    const userIds = [...new Set(claims.flatMap((c) => [c.userId, c.reviewedById]).filter(Boolean))] as string[];
    const vendorIds = [...new Set(claims.map((c) => c.vendorId))];
    const users = userIds.length ? await this.userRepo.findBy({ id: In(userIds) }) : [];
    const points = vendorIds.length ? await this.posRepo.findBy({ vendorId: In(vendorIds) }) : [];
    const userMap = new Map(users.map((u) => [u.id, u]));
    return claims
      .filter((c) => c.vendor)
      .map((c) => {
        const req = userMap.get(c.userId);
        const rev = c.reviewedById ? userMap.get(c.reviewedById) : null;
        return {
          id: c.id, status: c.status, createdAt: c.createdAt.toISOString(), byCode: !!c.code,
          vendor: { id: c.vendor.id, name: c.vendor.displayName, contactName: c.vendor.contactName,
            phone: c.vendor.contactPhone, points: points.filter((p) => p.vendorId === c.vendorId).map((p) => p.name) },
          requester: { name: req?.fullName ?? 'Client', phone: req?.phone ?? '—' },
          samePhone: !!req?.phone && req.phone === c.vendor.contactPhone,
          reviewedBy: rev?.fullName ?? null,
        };
      }).sort((a, b) => (a.status === 'PENDING' ? 0 : 1) - (b.status === 'PENDING' ? 0 : 1) || b.createdAt.localeCompare(a.createdAt));
  }

  async findAll(): Promise<ClaimRequest[]> {
    return this.repo.find({ order: { createdAt: 'DESC' }, relations: ['vendor'] });
  }

  async findPending(): Promise<ClaimRequest[]> {
    return this.repo.find({ where: { status: ClaimStatus.PENDING }, order: { createdAt: 'DESC' }, relations: ['vendor'] });
  }

  async findOne(id: string): Promise<ClaimRequest> {
    const claim = await this.repo.findOne({ where: { id }, relations: ['vendor'] });
    if (!claim) throw new NotFoundException('Demande introuvable.');
    return claim;
  }

  async create(dto: CreateClaimRequestDto, userId: string): Promise<ClaimRequest> {
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + CLAIM_EXPIRY_HOURS);
    const claim = this.repo.create({ ...dto, userId, expiresAt });
    return this.repo.save(claim);
  }

  /** Accepte ou refuse. Si accepté, relie la fiche au compte et passe les autres demandes en REJECTED. */
  async review(id: string, dto: ReviewClaimDto, reviewer: User): Promise<{ ok: true }> {
    const claim = await this.findOne(id);
    if (claim.status !== ClaimStatus.PENDING) throw new ConflictException('Demande déjà traitée.');
    if (dto.status === ClaimStatus.APPROVED) {
      const vendor = claim.vendor ?? await this.vendorRepo.findOneBy({ id: claim.vendorId });
      if (vendor?.userId) throw new ConflictException('Cette fiche est déjà rattachée à un compte.');
      const requester = await this.userRepo.findOneBy({ id: claim.userId });
      if (!requester) throw new NotFoundException('Compte demandeur introuvable.');
      if (vendor) await this.linkVendor(vendor, requester, reviewer);
      await this.repo.update(
        { vendorId: claim.vendorId, status: ClaimStatus.PENDING },
        { status: ClaimStatus.REJECTED, reviewedById: reviewer.id },
      );
    }
    await this.repo.update(id, { status: dto.status, reviewedById: reviewer.id });
    await this.audit(reviewer, `claim.${dto.status === ClaimStatus.APPROVED ? 'approve' : 'reject'}`, 'ClaimRequest', id, null, { status: dto.status });
    return { ok: true };
  }

  /** Agent/admin génère un code 6 chiffres valable 72 h pour un vendeur. */
  async generateClaimCode(vendorId: string, actor: User): Promise<{ code: string; expiresAt: string; whatsappUrl: string }> {
    const vendor = await this.findVendorOrThrow(vendorId);
    const code = String(Math.floor(100_000 + Math.random() * 900_000));
    const expiresAt = new Date(Date.now() + CLAIM_EXPIRY_HOURS * 3_600_000);

    // Expire les anciens codes en attente pour ce vendeur
    await this.repo.update(
      { vendorId, status: ClaimStatus.PENDING },
      { status: ClaimStatus.EXPIRED },
    );

    const claim = this.repo.create({
      vendorId, userId: actor.id, code, status: ClaimStatus.PENDING, expiresAt,
    });
    await this.repo.save(claim);
    await this.audit(actor, 'claim.code.create', 'Vendor', vendorId, null, { expiresAt: expiresAt.toISOString() });

    const text = `Bonjour ${vendor.contactName ?? ''}, voici ton code OKARE pour gérer ${vendor.displayName} toi-même : ${code}. `
      + 'Crée ton compte sur OKARE, puis « Je suis vendeur » dans ton profil. Code valable 72 h.';
    const whatsappUrl = `https://wa.me/${vendor.contactPhone.replace('+', '')}?text=${encodeURIComponent(text)}`;
    return { code, expiresAt: expiresAt.toISOString(), whatsappUrl };
  }

  /** Le vendeur saisit son code : rattachement immédiat si code valide et non expiré. */
  async claimByCode(code: string, user: User): Promise<{ vendorName: string }> {
    const claim = await this.repo.findOne({
      where: { code: code.replace(/\s/g, ''), status: ClaimStatus.PENDING },
      relations: ['vendor'],
    });
    if (!claim) throw new BadRequestException('Code inconnu. Vérifie les 6 chiffres ou demande un nouveau code à ton agent.');
    if (claim.expiresAt.getTime() < Date.now()) {
      await this.repo.update(claim.id, { status: ClaimStatus.EXPIRED });
      throw new BadRequestException('Code expiré (72 h). Demande un nouveau code à ton agent.');
    }
    const vendor = claim.vendor ?? await this.vendorRepo.findOneBy({ id: claim.vendorId });
    if (!vendor) throw new NotFoundException('Vendeur introuvable.');
    if (vendor.userId) throw new ConflictException('Cette fiche est déjà rattachée à un compte.');

    await this.linkVendor(vendor, user, user);
    await this.repo.update(claim.id, { status: ClaimStatus.APPROVED, reviewedById: claim.userId, userId: user.id });
    // Rejeter les autres demandes en attente pour ce vendeur
    await this.repo.update(
      { vendorId: claim.vendorId, status: ClaimStatus.PENDING },
      { status: ClaimStatus.REJECTED },
    );
    return { vendorName: vendor.displayName };
  }

  /** Sans code : demande par numéro de téléphone, à valider par un admin. */
  async claimByPhone(phone: string, user: User): Promise<{ vendorName: string }> {
    const vendor = await this.vendorRepo.findOneBy({ contactPhone: phone });
    if (!vendor || vendor.deletedAt) throw new NotFoundException('Aucune fiche vendeur avec ce numéro. Demande à ton agent de te créer, ou crée ton point de vente toi-même.');
    if (vendor.userId) throw new ConflictException('Cette fiche est déjà rattachée à un compte.');

    const existing = await this.repo.findOneBy({ vendorId: vendor.id, userId: user.id, status: ClaimStatus.PENDING });
    if (existing) throw new ConflictException('Ta demande est déjà en attente : un admin va la traiter.');

    const expiresAt = new Date(Date.now() + CLAIM_REQUEST_EXPIRY_DAYS * 86_400_000);
    const claim = this.repo.create({
      vendorId: vendor.id, userId: user.id, code: '', status: ClaimStatus.PENDING, expiresAt,
    });
    await this.repo.save(claim);
    await this.audit(user, 'claim.request', 'Vendor', vendor.id, null, { phone });
    return { vendorName: vendor.displayName };
  }

  /** Demandes de l'utilisateur connecté. */
  async findMine(userId: string): Promise<MyClaimRow[]> {
    const claims = await this.repo.find({
      where: { userId },
      order: { createdAt: 'DESC' },
      relations: ['vendor'],
    });
    return claims
      .filter((c) => c.vendor)
      .map((c) => ({
        id: c.id, vendorName: c.vendor.displayName, status: c.status,
        createdAt: c.createdAt.toISOString(), byCode: !!c.code,
      }));
  }
}
