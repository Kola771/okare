import { IsDateString, IsEnum, IsUUID } from 'class-validator';
import { AdPlan } from '@/entities/subscription-order.entity';

/** DTO pour inscrire un point de vente en liste d'attente pour une zone. */
export class CreateWaitlistEntryDto {
  @IsUUID('4')
  zoneId: string;

  @IsUUID('4')
  posId: string;

  @IsEnum(AdPlan)
  plan: AdPlan;

  @IsDateString()
  wantedStart: string;

  @IsDateString()
  wantedEnd: string;
}
