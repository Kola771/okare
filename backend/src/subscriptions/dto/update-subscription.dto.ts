import { IsDateString, IsEnum, IsOptional, IsString, IsUUID } from 'class-validator';
import { SubscriptionStatus } from '@/entities/subscription.entity';

/** DTO pour mettre à jour un abonnement (statut, annulation, paiement). */
export class UpdateSubscriptionDto {
  @IsEnum(SubscriptionStatus)
  @IsOptional()
  status?: SubscriptionStatus;

  @IsDateString()
  @IsOptional()
  paidAt?: string;

  @IsDateString()
  @IsOptional()
  cancelledAt?: string;

  @IsUUID('4')
  @IsOptional()
  cancelledById?: string;

  @IsString()
  @IsOptional()
  cancelReason?: string;
}
