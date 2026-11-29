import { IsUUID, IsBoolean, IsOptional } from 'class-validator';

/** DTO pour ajouter un point de vente en favori. notifyDaily active les notifications de plats du jour. */
export class CreateFavoriteDto {
  @IsUUID('4', { message: 'Le posId doit être un UUID valide.' })
  posId: string;

  @IsBoolean()
  @IsOptional()
  notifyDaily?: boolean;
}
