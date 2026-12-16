import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { createHash, randomUUID } from 'crypto';
import * as argon2 from 'argon2';
import { DataSource, IsNull, QueryFailedError, Repository } from 'typeorm';
import { Role, User } from '@/entities/user.entity';
import { Session } from '@/entities/session.entity';
import { Zone } from '@/entities/zone.entity';
import { Favorite } from '@/entities/favorite.entity';
import { ContactEvent } from '@/entities/contact-event.entity';
import { Review } from '@/entities/review.entity';
import { LoginDto, RegisterDto, UpdateMeDto } from './dto/auth.dto';
import { AuthResult, Me, RequestMeta } from './auth.types';

/** Mots de passe refusés car trop courants (même liste que le front : shared/validate.ts). */
const COMMON_PASSWORDS = ['123456', '1234567', '12345678', 'azerty', 'qwerty', 'password', 'motdepasse', '000000', '111111'];

/** Règles du mot de passe (décision du porteur, 22/11/2026) — mêmes libellés que PASSWORD_RULES du front. */
const PASSWORD_RULES: { label: string; ok: (v: string) => boolean }[] = [
  { label: '8 caractères au moins', ok: (v) => v.length >= 8 },
  { label: 'une majuscule', ok: (v) => /[A-ZÀ-ÖØ-Þ]/.test(v) },
  { label: 'un chiffre', ok: (v) => /\d/.test(v) },
  { label: 'un caractère spécial (! ? @ # * …)', ok: (v) => /[^A-Za-zÀ-ÖØ-öø-ÿ0-9\s]/.test(v) },
];

export function passwordError(v: string): string | null {
  const missing = PASSWORD_RULES.filter((r) => !r.ok(v)).map((r) => r.label);
  if (missing.length) return `Il manque : ${missing.join(', ')}.`;
  if (COMMON_PASSWORDS.includes(v.toLowerCase())) return 'Ce mot de passe est trop courant.';
  return null;
}

/** Numéro masqué : +229 01 •• •• •• 47 (même rendu que maskPhone du front). */
export function maskPhone(e164: string | null): string {
  if (!e164) return '';
  const local = e164.replace('+229', '');
  return `+229 ${local.slice(0, 2)} •• •• •• ${local.slice(-2)}`;
}

const sha256 = (v: string) => createHash('sha256').update(v).digest('hex');

/** Violation de contrainte d'unicité (PostgreSQL 23505, MySQL ER_DUP_ENTRY). */
function isUniqueViolation(e: unknown): boolean {
  if (!(e instanceof QueryFailedError)) return false;
  const d = e.driverError as { code?: string } | undefined;
  return d?.code === '23505' || d?.code === 'ER_DUP_ENTRY';
}

/**
 * Authentification et compte — /api/v1/auth.
 *
 * - Hachage argon2id des mots de passe.
 * - Chaque connexion crée une ligne `sessions` ; le JWT porte { sub: userId, sid: sessionId }.
 *   JwtStrategy vérifie la session à chaque requête : révoquer la ligne déconnecte immédiatement.
 * - Le jeton n'est jamais stocké en clair : seul son SHA-256 est en base.
 */
@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  /** Hash argon2 d'un mot de passe aléatoire, vérifié quand le numéro est inconnu (temps de réponse constant). */
  private readonly dummyHash = argon2.hash(randomUUID(), { type: argon2.argon2id });

  constructor(
    private readonly jwt: JwtService,
    @InjectDataSource() private readonly dataSource: DataSource,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Session) private readonly sessions: Repository<Session>,
  ) {}

  async register(dto: RegisterDto, meta: RequestMeta): Promise<AuthResult> {
    const pwdErr = passwordError(dto.password);
    if (pwdErr) {
      throw new BadRequestException({ code: 'VALIDATION', message: pwdErr, details: { password: pwdErr } });
    }
    if (await this.users.exist({ where: { phone: dto.phone }, withDeleted: true })) {
      throw this.phoneTaken();
    }

    let user: User;
    try {
      user = await this.users.save(
        this.users.create({
          phone: dto.phone,
          passwordHash: await argon2.hash(dto.password, { type: argon2.argon2id }),
          role: Role.CLIENT,
          lastSeenAt: new Date(),
        }),
      );
    } catch (e) {
      if (isUniqueViolation(e)) throw this.phoneTaken();
      this.logger.error('Erreur inscription', e);
      throw new InternalServerErrorException("Impossible de créer le compte.");
    }

    return { token: await this.openSession(user, meta), me: await this.toMe(user) };
  }

  async login(dto: LoginDto, meta: RequestMeta): Promise<AuthResult> {
    const user = await this.users
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .where('u.phone = :phone', { phone: dto.phone })
      .getOne();
    // Toujours vérifier un hash (même factice) pour ne pas révéler par le temps de réponse si le numéro existe.
    const hash = user?.passwordHash ?? (await this.dummyHash);
    const ok = await argon2.verify(hash, dto.password).catch(() => false);
    if (!user || !user.passwordHash || !ok) {
      throw new UnauthorizedException({ code: 'INVALID_CREDENTIALS', message: 'Numéro ou mot de passe incorrect.' });
    }
    if (user.isBlocked) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Ce compte est bloqué. Contacte OKARE.' });
    }

    user.lastSeenAt = new Date();
    await this.users.update(user.id, { lastSeenAt: user.lastSeenAt });
    return { token: await this.openSession(user, meta), me: await this.toMe(user) };
  }

  async logout(sessionId: string): Promise<{ ok: true }> {
    await this.sessions.update({ id: sessionId, revokedAt: IsNull() }, { revokedAt: new Date() });
    return { ok: true };
  }

  async getMe(user: User): Promise<Me> {
    return this.toMe(user);
  }

  async updateMe(user: User, dto: UpdateMeDto): Promise<Me> {
    const patch: Partial<User> = {};
    if (dto.fullName !== undefined) patch.fullName = dto.fullName.trim();
    if (dto.email !== undefined) patch.email = dto.email?.trim().toLowerCase() || null;
    if (dto.budgetMaxXof !== undefined) patch.budgetMaxXof = dto.budgetMaxXof;
    if (dto.notifyFavorites !== undefined) patch.notifyFavorites = dto.notifyFavorites;
    if (dto.askFollowUp !== undefined) patch.askFollowUp = dto.askFollowUp;
    if (dto.notifyNews !== undefined) patch.notifyNews = dto.notifyNews;
    if (dto.homeZoneId !== undefined) {
      const zone = await this.dataSource.getRepository(Zone).findOne({ where: { id: dto.homeZoneId } });
      if (!zone) {
        throw new BadRequestException({ code: 'VALIDATION', message: 'Zone inconnue.', details: { homeZoneId: 'Zone inconnue.' } });
      }
      patch.homeZoneId = zone.id;
    }

    if (Object.keys(patch).length) {
      try {
        await this.users.update(user.id, patch);
      } catch (e) {
        if (isUniqueViolation(e)) {
          throw new ConflictException({ code: 'CONFLICT', message: 'Cet e-mail est déjà utilisé.', details: { email: 'E-mail déjà utilisé.' } });
        }
        this.logger.error(`Erreur mise à jour profil ${user.id}`, e);
        throw new InternalServerErrorException('Impossible de mettre à jour le profil.');
      }
    }

    const fresh = await this.users.findOne({ where: { id: user.id } });
    if (!fresh) throw new NotFoundException('Utilisateur introuvable.');
    return this.toMe(fresh);
  }

  /**
   * Suppression du compte : soft-delete, libération des identifiants uniques (téléphone, e-mail, Google)
   * pour permettre une réinscription, suppression des favoris et révocation de toutes les sessions.
   */
  async deleteMe(user: User): Promise<{ ok: true }> {
    await this.dataSource.transaction(async (m) => {
      await m.delete(Favorite, { userId: user.id });
      await m.update(Session, { userId: user.id, revokedAt: IsNull() }, { revokedAt: new Date() });
      await m.update(User, user.id, { phone: null, email: null, googleSub: null, passwordHash: null });
      await m.softDelete(User, user.id);
    });
    return { ok: true };
  }

  /** Phase 2 : envoi d'un code par SMS. Pour l'instant, réponse neutre (ne révèle pas si le numéro existe). */
  forgotPassword(): { ok: true } {
    return { ok: true };
  }

  // ---------------------------------------------------------------------------

  private phoneTaken() {
    return new ConflictException({
      code: 'PHONE_TAKEN',
      message: 'Ce numéro a déjà un compte. Connecte-toi.',
      details: { phone: 'Numéro déjà utilisé.' },
    });
  }

  /** Crée la session et signe le JWT { sub, sid }. L'id de session est choisi avant la signature. */
  private async openSession(user: User, meta: RequestMeta): Promise<string> {
    const sid = randomUUID();
    const token = await this.jwt.signAsync({ sub: user.id, sid });
    const { exp } = this.jwt.decode<{ exp: number }>(token);
    await this.sessions.insert({
      id: sid,
      userId: user.id,
      tokenHash: sha256(token),
      deviceId: meta.deviceId?.slice(0, 255) ?? null,
      userAgent: meta.userAgent,
      ipHash: meta.ip ? sha256(meta.ip) : null,
      expiresAt: new Date(exp * 1000),
    });
    return token;
  }

  private async toMe(u: User): Promise<Me> {
    const m = this.dataSource.manager;
    const [zone, contacts, favorites, reviews] = await Promise.all([
      u.homeZoneId ? m.findOne(Zone, { where: { id: u.homeZoneId } }) : Promise.resolve(null),
      m.count(ContactEvent, { where: { userId: u.id } }),
      m.count(Favorite, { where: { userId: u.id } }),
      m.count(Review, { where: { userId: u.id } }),
    ]);
    return {
      id: u.id,
      phoneMasked: maskPhone(u.phone),
      phoneVerified: !!u.phoneVerifiedAt,
      email: u.email,
      fullName: u.fullName,
      role: u.role,
      homeZoneId: u.homeZoneId,
      homeZoneName: zone?.name ?? null,
      budgetMaxXof: u.budgetMaxXof,
      notifyFavorites: u.notifyFavorites,
      askFollowUp: u.askFollowUp,
      notifyNews: u.notifyNews,
      createdAt: new Date(u.createdAt).toISOString(),
      hasGoogle: !!u.googleSub,
      stats: { contacts, favorites, reviews },
    };
  }
}
