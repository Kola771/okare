import {
  IsString,
  IsEnum,
  IsInt,
  IsOptional,
  IsObject,
  Min,
} from 'class-validator';
import { MediaStatus } from '@/entities/media.entity';

/** DTO pour modifier un média existant : ordre d'affichage, variantes, statut de modération. */
export class UpdateMediaDto {
  @IsInt()
  @Min(0)
  @IsOptional()
  sortOrder?: number;

  @IsObject()
  @IsOptional()
  variants?: Record<string, unknown>;

  @IsInt()
  @IsOptional()
  width?: number;

  @IsInt()
  @IsOptional()
  height?: number;

  @IsEnum(MediaStatus, { message: 'Statut invalide.' })
  @IsOptional()
  status?: MediaStatus;

  @IsString()
  @IsOptional()
  rejectionReason?: string;
}
