import { IsDateString, IsEnum, IsOptional, IsString } from 'class-validator';
import { OrderStatus } from '@/entities/subscription-order.entity';

/** DTO pour mettre à jour une commande (statut, paiement, lien reçu). */
export class UpdateSubscriptionOrderDto {
  @IsEnum(OrderStatus)
  @IsOptional()
  status?: OrderStatus;

  @IsDateString()
  @IsOptional()
  holdUntil?: string;

  @IsDateString()
  @IsOptional()
  paidAt?: string;

  @IsString()
  @IsOptional()
  receiptUrl?: string;
}
