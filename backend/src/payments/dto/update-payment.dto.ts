import {
  IsDateString,
  IsEnum,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';
import { PaymentMethod, PaymentStatus } from '@/entities/payment.entity';

/** DTO pour mettre à jour un paiement (statut, infos prestataire, remboursement). */
export class UpdatePaymentDto {
  @IsEnum(PaymentStatus)
  @IsOptional()
  status?: PaymentStatus;

  @IsEnum(PaymentMethod)
  @IsOptional()
  method?: PaymentMethod;

  @IsString()
  @MaxLength(255)
  @IsOptional()
  providerTransactionId?: string;

  @IsString()
  @MaxLength(255)
  @IsOptional()
  providerReference?: string;

  @IsString()
  @IsOptional()
  checkoutUrl?: string;

  @IsInt()
  @Min(0)
  @IsOptional()
  feeXof?: number;

  @IsDateString()
  @IsOptional()
  approvedAt?: string;

  @IsDateString()
  @IsOptional()
  failedAt?: string;

  @IsString()
  @IsOptional()
  failureReason?: string;

  @IsDateString()
  @IsOptional()
  refundedAt?: string;

  @IsUUID('4')
  @IsOptional()
  refundedById?: string;

  @IsString()
  @IsOptional()
  refundReason?: string;

  @IsString()
  @MaxLength(50)
  @IsOptional()
  receiptNumber?: string;

  @IsObject()
  @IsOptional()
  lastProviderStatus?: Record<string, unknown>;
}
