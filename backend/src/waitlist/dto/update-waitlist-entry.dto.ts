import { IsDateString, IsEnum, IsOptional } from 'class-validator';
import { WaitlistStatus } from '@/entities/waitlist-entry.entity';

/** DTO pour mettre à jour une entrée de liste d'attente (statut, offre). */
export class UpdateWaitlistEntryDto {
  @IsEnum(WaitlistStatus)
  @IsOptional()
  status?: WaitlistStatus;

  @IsDateString()
  @IsOptional()
  offeredAt?: string;

  @IsDateString()
  @IsOptional()
  offerExpiresAt?: string;
}
