import { IsUUID, IsBoolean, IsOptional } from 'class-validator';

/** DTO pour créer un suivi de contact. askDish indique si le suivi demande un retour sur un plat spécifique. */
export class CreateContactFollowUpDto {
  @IsUUID('4')
  contactId: string;

  @IsUUID('4')
  posId: string;

  @IsBoolean()
  @IsOptional()
  askDish?: boolean;
}
