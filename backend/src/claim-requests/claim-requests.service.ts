import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Repository } from 'typeorm';
import { ClaimRequest, ClaimStatus } from '@/entities/claim-request.entity';
import { User, Role } from '@/entities/user.entity';
import { PointOfSale } from '@/entities/point-of-sale.entity';
import { Vendor } from '@/entities/vendor.entity';
import { CreateClaimRequestDto } from './dto/create-claim-request.dto';
import { ReviewClaimDto } from './dto/review-claim.dto';

const CLAIM_EXPIRY_HOURS = 72;

export interface AdminClaimRow {
  id: string; status: string; createdAt: string; byCode: boolean;
  vendor: { id: string; name: string; contactName: string | null; phone: string; points: string[] };
  requester: { name: string; phone: string }; samePhone: boolean; reviewedBy: string | null;
}

@Injectable()
export class ClaimRequestsService {
  private readonly logger = new Logger(ClaimRequestsService.name);

  constructor(
    @InjectRepository(ClaimRequest) private readonly repo: Repository<ClaimRequest>,
    @InjectRepository(User) private readonly userRepo: Repository<User>,
    @InjectRepository(PointOfSale) private readonly posRepo: Repository<PointOfSale>,
  ) {}

  /** Liste enrichie pour le dashboard admin (format AdminClaimRow). */
  async findAllForAdmin(): Promise<AdminClaimRow[]> {
    const claims = await this.repo.find({ order: { createdAt: 'DESC' }, relations: ['vendor'] });
    const userIds = [...new Set(claims.flatMap((c) => [c.userId, c.reviewedById]).filter(Boolean))] as string[];
    const vendorIds = [...new Set(claims.map((c) => c.vendorId))];
    const users = userIds.length ? await this.userRepo.find({ where: { id: In(userIds) }, select: { id: true, fullName: true, phone: true } }) : [];
    const points = vendorIds.length ? await this.posRepo.find({ where: { vendorId: In(vendorIds), deletedAt: IsNull() }, select: { id: true, vendorId: true, name: true } }) : [];
    const userMap = new Map(users.map((u) => [u.id, u]));
    return claims.map((c) => {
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
  async review(id: string, dto: ReviewClaimDto, reviewerId: string): Promise<{ ok: true }> {
    const claim = await this.findOne(id);
    if (claim.status !== ClaimStatus.PENDING) throw new ConflictException('Demande déjà traitée.');
    if (dto.status === ClaimStatus.APPROVED) {
      const vendor = claim.vendor ?? await this.repo.manager.getRepository(Vendor).findOneBy({ id: claim.vendorId });
      if (vendor?.userId) throw new ConflictException('Cette fiche est déjà rattachée à un compte.');
      const requester = await this.userRepo.findOneBy({ id: claim.userId });
      if (!requester) throw new NotFoundException('Compte demandeur introuvable.');
      if (vendor) {
        vendor.userId = requester.id;
        await this.repo.manager.getRepository(Vendor).update(vendor.id, { userId: requester.id });
      }
      if (requester.role === Role.CLIENT) await this.userRepo.update(requester.id, { role: Role.VENDOR });
      await this.repo.update(
        { vendorId: claim.vendorId, status: ClaimStatus.PENDING },
        { status: ClaimStatus.REJECTED, reviewedById: reviewerId },
      );
    }
    await this.repo.update(id, { status: dto.status, reviewedById: reviewerId });
    return { ok: true };
  }
}
