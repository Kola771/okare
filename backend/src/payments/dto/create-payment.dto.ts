import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';
import { PaymentOrigin } from '@/entities/subscription-order.entity';
import { PaymentMethod } from '@/entities/payment.entity';

/** DTO pour initier un paiement FedaPay lié à une commande. */
export class CreatePaymentDto {
  @IsUUID('4')
  orderId: string;

  @IsUUID('4')
  vendorId: string;

  @IsInt()
  @Min(1)
  amountXof: number;

  @IsString()
  @MaxLength(10)
  @IsOptional()
  currency?: string;

  @IsString()
  @MaxLength(30)
  @IsOptional()
  provider?: string;

  @IsEnum(PaymentMethod)
  @IsOptional()
  method?: PaymentMethod;

  @IsString()
  @MaxLength(30)
  @IsOptional()
  payerPhone?: string;

  @IsString()
  @MaxLength(255)
  @IsOptional()
  payerName?: string;

  @IsString()
  @MaxLength(255)
  @IsOptional()
  payerEmail?: string;

  @IsEnum(PaymentOrigin)
  origin: PaymentOrigin;
}
