import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';
import { OrderStatus, PaymentOrigin } from '@/entities/subscription-order.entity';

/** DTO pour créer une commande d'abonnement publicitaire. */
export class CreateSubscriptionOrderDto {
  @IsString()
  @MaxLength(30)
  number: string;

  @IsUUID('4')
  vendorId: string;

  @IsEnum(PaymentOrigin)
  origin: PaymentOrigin;

  @IsEnum(OrderStatus)
  @IsOptional()
  status?: OrderStatus;

  @IsInt()
  @Min(0)
  subtotalXof: number;

  @IsInt()
  @Min(0)
  discountXof: number;

  @IsInt()
  @Min(0)
  totalXof: number;
}
