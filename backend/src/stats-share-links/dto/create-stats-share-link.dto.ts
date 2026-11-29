import { IsUUID, IsDateString } from 'class-validator';

/** DTO pour créer un lien de partage de statistiques. Le token est généré côté serveur. */
export class CreateStatsShareLinkDto {
  @IsUUID('4')
  posId: string;

  @IsDateString()
  expiresAt: string;
}
