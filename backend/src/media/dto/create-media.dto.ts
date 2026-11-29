import {
  IsString,
  IsUUID,
  IsEnum,
  IsInt,
  IsOptional,
  IsObject,
  Min,
} from 'class-validator';
import { MediaOwner } from '@/entities/media.entity';

/** DTO pour enregistrer un nouveau média. ownerType/ownerId lient le média à son propriétaire (POS, plat, vendeur…). */
export class CreateMediaDto {
  @IsEnum(MediaOwner, { message: 'ownerType invalide.' })
  ownerType: MediaOwner;

  @IsUUID('4', { message: "L'ownerId doit être un UUID valide." })
  ownerId: string;

  @IsInt()
  @Min(0)
  @IsOptional()
  sortOrder?: number;

  @IsString({ message: "L'originalKey (clé S3) est requise." })
  originalKey: string;

  @IsObject({ message: 'Les variants doivent être un objet JSON.' })
  variants: Record<string, unknown>;

  @IsInt()
  @IsOptional()
  width?: number;

  @IsInt()
  @IsOptional()
  height?: number;
}
