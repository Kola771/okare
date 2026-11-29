import { IsOptional, IsString } from 'class-validator';

/** DTO pour désactiver une campagne de lancement en cours. */
export class DeactivateLaunchDto {
  @IsString()
  @IsOptional()
  deactivationReason?: string;
}
