import {
  IsString,
  IsUUID,
  IsEnum,
  IsOptional,
  IsObject,
  MaxLength,
} from 'class-validator';
import { Role } from '@/entities/user.entity';

/** DTO pour enregistrer une entrée dans le journal d'audit. before/after = snapshots JSON avant/après la modification. */
export class CreateAuditLogDto {
  @IsUUID('4')
  @IsOptional()
  actorId?: string;

  @IsEnum(Role)
  @IsOptional()
  actorRole?: Role;

  @IsString()
  @MaxLength(255)
  action: string;

  @IsString()
  @MaxLength(255)
  entityType: string;

  @IsUUID('4')
  entityId: string;

  @IsObject()
  @IsOptional()
  before?: Record<string, unknown>;

  @IsObject()
  @IsOptional()
  after?: Record<string, unknown>;

  @IsString()
  @MaxLength(255)
  @IsOptional()
  ipHash?: string;
}
