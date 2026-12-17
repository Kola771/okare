import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

/** DTO pour vérifier un nom de point de vente avant la création. Sans zone : étape 1 ; avec zone : étape 2. */
export class CheckNameDto {
  @IsString()
  @MaxLength(255)
  name: string;

  @IsUUID('4')
  @IsOptional()
  zoneId?: string;

  /** Équipe seulement ; ignoré pour un vendeur, dont la fiche est retrouvée à partir du compte. */
  @IsUUID('4')
  @IsOptional()
  vendorId?: string;
}
